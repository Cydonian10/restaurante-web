import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource, IsNull } from 'typeorm';
import { DiningTable } from '../../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../../dining/entities/table-session.entity.js';
import { Product } from '../../../products/entities/product.entity.js';
import { ProductType } from '../../../products/enums/product-type.enum.js';
import {
  CatalogSnapshot,
  type SnapshotProduct,
} from '../../entities/catalog-snapshot.entity.js';
import { MenuSelection } from '../../entities/menu-selection.entity.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { Order } from '../../entities/order.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { CreateTableOrderCommand } from './create-table-order.command.js';
import { KitchenEvents } from '../../realtime/kitchen-events.service.js';

@CommandHandler(CreateTableOrderCommand)
export class CreateTableOrderHandler implements ICommandHandler<CreateTableOrderCommand> {
  constructor(
    private readonly db: DataSource,
    @Optional() private readonly events?: KitchenEvents,
  ) {}

  async execute({ tableId, input }: CreateTableOrderCommand) {
    const created = await this.db.transaction(async (manager) => {
      // El bloqueo de mesa serializa apertura de atención y numeración de clientes.
      const table = await manager.getRepository(DiningTable).findOne({
        where: { id: tableId, active: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!table) throw new NotFoundException('Mesa no encontrada');
      const snapshot = await manager
        .getRepository(CatalogSnapshot)
        .findOneBy({ id: input.snapshotId });
      if (!snapshot)
        throw new NotFoundException('Instantánea de catálogo no encontrada');
      const snapshotProducts = new Map(
        snapshot.products.map((product) => [product.id, product]),
      );
      const ids = new Set<string>();
      for (const line of input.items) {
        ids.add(line.productId);
        for (const selection of line.selections ?? []) {
          if (selection.extraProductId) ids.add(selection.extraProductId);
          if (selection.drinkProductId) ids.add(selection.drinkProductId);
        }
      }
      // Orden global de bloqueos evita interbloqueos entre pedidos de distintas mesas.
      const products = await manager
        .getRepository(Product)
        .createQueryBuilder('product')
        .where('product.id IN (:...ids)', { ids: [...ids].sort() })
        .orderBy('product.id', 'ASC')
        .setLock('pessimistic_read')
        .getMany();
      const current = new Map(products.map((product) => [product.id, product]));
      const validateProduct = (
        id: string,
        type?: ProductType,
      ): SnapshotProduct => {
        const frozen = snapshotProducts.get(id);
        const product = current.get(id);
        if (!frozen || !product || !product.disponible || product.deletedAt)
          throw new ConflictException(
            'Un producto o selección ya no está disponible',
          );
        if (type && (frozen.tipo !== type || product.tipo !== type))
          throw new BadRequestException(
            'Tipo de producto o selección inválido',
          );
        if (product.tipo !== frozen.tipo)
          throw new ConflictException('El tipo de un producto ha cambiado');
        return frozen;
      };
      for (const line of input.items) {
        const product = validateProduct(line.productId);
        if (line.selections?.length && product.tipo !== ProductType.MENU)
          throw new BadRequestException('Las selecciones requieren un menú');
        for (const selection of line.selections ?? []) {
          if (selection.extraProductId)
            validateProduct(selection.extraProductId, ProductType.EXTRA);
          if (selection.drinkProductId)
            validateProduct(selection.drinkProductId, ProductType.BEBIDA_MENU);
        }
      }
      let session = await manager.getRepository(TableSession).findOne({
        where: { tableId, closedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session) {
        if (input.customerId)
          throw new BadRequestException(
            'El cliente no pertenece a la atención de esta mesa',
          );
        session = await manager.save(TableSession, {
          tableId,
          partySize: 1,
          responsibleName: null,
        });
      }
      let customer: TableSessionCustomer;
      if (input.customerId) {
        const found = await manager
          .getRepository(TableSessionCustomer)
          .findOneBy({ id: input.customerId, tableSessionId: session.id });
        if (!found)
          throw new BadRequestException(
            'El cliente no pertenece a la atención de esta mesa',
          );
        customer = found;
        const payment = await manager.getRepository(Payment).findOneBy({
          tableSessionCustomerId: customer.id,
        });
        if (payment)
          throw new ConflictException(
            'No se pueden agregar productos a una cuenta pagada',
          );
      } else {
        const latest = await manager
          .getRepository(TableSessionCustomer)
          .findOne({
            where: { tableSessionId: session.id },
            order: { sequence: 'DESC' },
          });
        customer = await manager.save(TableSessionCustomer, {
          tableSessionId: session.id,
          sequence: (latest?.sequence ?? 0) + 1,
          name: input.customerName?.trim() || null,
        });
      }
      const order = await manager.save(Order, {
        tableSessionId: session.id,
        customerId: customer.id,
      });
      const items: OrderItem[] = [];
      for (const line of input.items) {
        const product = snapshotProducts.get(line.productId)!;
        for (let i = 0; i < line.quantity; i++) {
          const item = await manager.save(OrderItem, {
            orderId: order.id,
            productId: product.id,
            productName: product.nombre,
            unitPrice: product.precio,
            status: OrderItemStatus.PENDING,
            deliveredAt: null,
            cancellationReason: null,
            cancelledAt: null,
            cancelledByUserId: null,
          });
          const selection = line.selections?.[i];
          if (selection?.extraProductId || selection?.drinkProductId) {
            await manager.save(MenuSelection, {
              orderItemId: item.id,
              extraProductId: selection.extraProductId ?? null,
              drinkProductId: selection.drinkProductId ?? null,
            });
          }
          items.push(item);
        }
      }
      return { sessionId: session.id, customer, order: { ...order, items } };
    });
    await this.events?.orderCreated(created.order.id);
    return created;
  }
}
