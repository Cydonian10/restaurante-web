import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { Order } from '../../entities/order.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { closeSessionIfResolved, lockOpenSession } from '../order-items.js';
import { AdvanceOrderItemCommand } from './advance-order-item.command.js';
import { KitchenEvents } from '../../realtime/kitchen-events.service.js';

const previousStatus: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  [OrderItemStatus.IN_PREPARATION]: OrderItemStatus.PENDING,
  [OrderItemStatus.READY]: OrderItemStatus.IN_PREPARATION,
  [OrderItemStatus.DELIVERED]: OrderItemStatus.READY,
};

@CommandHandler(AdvanceOrderItemCommand)
export class AdvanceOrderItemHandler implements ICommandHandler<AdvanceOrderItemCommand> {
  constructor(
    private readonly db: DataSource,
    @Optional() private readonly events?: KitchenEvents,
  ) {}

  async execute({ itemId, status, role }: AdvanceOrderItemCommand) {
    if (
      !(
        [UserRole.ADMIN, UserRole.COCINA, UserRole.MOZO] as UserRole[]
      ).includes(role) ||
      (role === UserRole.MOZO && status !== OrderItemStatus.DELIVERED) ||
      (role === UserRole.COCINA && status === OrderItemStatus.DELIVERED)
    ) {
      throw new ForbiddenException(
        'Rol no autorizado para cambiar este estado',
      );
    }
    const item = await this.db.transaction(async (manager) => {
      const existing = await manager.findOneBy(OrderItem, { id: itemId });
      if (!existing)
        throw new NotFoundException('Unidad de pedido no encontrada');
      const order = await manager.findOneBy(Order, { id: existing.orderId });
      if (!order) throw new NotFoundException('Orden no encontrada');
      await lockOpenSession(manager, order.tableSessionId);
      const item = await manager.getRepository(OrderItem).findOne({
        where: { id: itemId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new NotFoundException('Unidad de pedido no encontrada');
      if (!previousStatus[status] || item.status !== previousStatus[status])
        throw new ConflictException(
          'Transición de estado inválida o desactualizada',
        );
      item.status = status;
      item.deliveredAt =
        status === OrderItemStatus.DELIVERED ? new Date() : null;
      const saved = await manager.save(OrderItem, item);
      await closeSessionIfResolved(manager, order.tableSessionId);
      return saved;
    });
    await this.events?.itemStatusChanged(item.id);
    return item;
  }
}
