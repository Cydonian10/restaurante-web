import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { In, IsNull, type EntityManager } from 'typeorm';
import { TableSession } from '../../dining/entities/table-session.entity.js';
import { Product } from '../../products/entities/product.entity.js';
import { ProductType } from '../../products/enums/product-type.enum.js';
import { Order } from '../entities/order.entity.js';
import { OrderItem } from '../entities/order-item.entity.js';
import { MenuSelection } from '../entities/menu-selection.entity.js';
import { Payment } from '../entities/payment.entity.js';
import { TableSessionCustomer } from '../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../enums/order-item-status.enum.js';

export interface OrderLine {
  productId: string;
  quantity: number;
  selections?: { extraProductId?: string; drinkProductId?: string }[];
}

export async function lockOpenSession(manager: EntityManager, id: string) {
  const session = await manager.getRepository(TableSession).findOne({
    where: { id },
    lock: { mode: 'pessimistic_write' },
  });
  if (!session) throw new NotFoundException('Atención no encontrada');
  if (session.closedAt) throw new ConflictException('La atención está cerrada');
  return session;
}

/** Call within a transaction after lockOpenSession has locked this session. */
export async function closeSessionIfResolved(
  manager: EntityManager,
  sessionId: string,
) {
  const session = await manager
    .getRepository(TableSession)
    .findOneBy({ id: sessionId });
  if (!session || session.closedAt) return false;

  const customers = await manager.getRepository(TableSessionCustomer).findBy({
    tableSessionId: sessionId,
  });
  const orders = await manager.getRepository(Order).findBy({
    tableSessionId: sessionId,
  });
  const items = orders.length
    ? await manager.getRepository(OrderItem).findBy({
        orderId: In(orders.map(({ id }) => id)),
      })
    : [];
  const allUnitsResolved = items.every(
    (item) =>
      item.status === OrderItemStatus.DELIVERED ||
      item.status === OrderItemStatus.CANCELLED,
  );
  if (!allUnitsResolved) return false;

  const centsByCustomer = new Map<string, bigint>(
    customers.map(({ id }) => [id, 0n] as const),
  );
  const customerIdByOrderId = new Map<string, string>(
    orders.map(({ id, customerId }) => [id, customerId] as const),
  );
  for (const item of items) {
    if (item.status !== OrderItemStatus.DELIVERED) continue;
    const [whole, fraction = ''] = item.unitPrice.split('.');
    const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
    const customerId = customerIdByOrderId.get(item.orderId);
    if (customerId) {
      centsByCustomer.set(
        customerId,
        (centsByCustomer.get(customerId) ?? 0n) + cents,
      );
    }
  }

  const payments = customers.length
    ? await manager.getRepository(Payment).findBy({
        tableSessionCustomerId: In(customers.map(({ id }) => id)),
      })
    : [];
  const paidCustomerIds = new Set(
    payments.map(({ tableSessionCustomerId }) => tableSessionCustomerId),
  );
  const allPositiveAccountsPaid = customers.every(
    ({ id }) =>
      (centsByCustomer.get(id) ?? 0n) === 0n || paidCustomerIds.has(id),
  );
  if (!allPositiveAccountsPaid) return false;

  session.closedAt = new Date();
  await manager.save(TableSession, session);
  return true;
}

export async function saveOrderItems(
  manager: EntityManager,
  orderId: string,
  lines: OrderLine[],
) {
  if (!Array.isArray(lines) || lines.length === 0)
    throw new BadRequestException('La orden requiere ítems');
  const productRepo = manager.getRepository(Product);
  const getProduct = async (id: string, type?: ProductType) => {
    const product = await productRepo.findOne({
      where: { id, disponible: true, deletedAt: IsNull() },
    });
    if (!product || (type && product.tipo !== type))
      throw new BadRequestException('Producto o selección inválida');
    return product;
  };
  const items: OrderItem[] = [];
  for (const line of lines) {
    if (
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      !line.productId ||
      (line.selections !== undefined &&
        (!Array.isArray(line.selections) ||
          line.selections.length > line.quantity))
    )
      throw new BadRequestException('Cantidad o selecciones inválidas');
    const product = await getProduct(line.productId);
    if (line.selections?.length && product.tipo !== ProductType.MENU)
      throw new BadRequestException('Las selecciones requieren un menú');
    for (let i = 0; i < line.quantity; i++) {
      const selection = line.selections?.[i];
      if (selection?.extraProductId)
        await getProduct(selection.extraProductId, ProductType.EXTRA);
      if (selection?.drinkProductId)
        await getProduct(selection.drinkProductId, ProductType.BEBIDA_MENU);
      const item = await manager.save(OrderItem, {
        orderId,
        productId: product.id,
        productName: product.nombre,
        unitPrice: product.precio,
        status: OrderItemStatus.PENDING,
        deliveredAt: null,
        cancellationReason: null,
        cancelledAt: null,
        cancelledByUserId: null,
      });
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
  return items;
}
