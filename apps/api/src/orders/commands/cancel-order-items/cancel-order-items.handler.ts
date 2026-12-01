import {
  BadRequestException,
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
import { KitchenEvents } from '../../realtime/kitchen-events.service.js';
import { closeSessionIfResolved, lockOpenSession } from '../order-items.js';
import { CancelOrderItemsCommand } from './cancel-order-items.command.js';

@CommandHandler(CancelOrderItemsCommand)
export class CancelOrderItemsHandler implements ICommandHandler<CancelOrderItemsCommand> {
  constructor(
    private readonly db: DataSource,
    @Optional() private readonly events?: KitchenEvents,
  ) {}

  async execute({
    orderId,
    reason,
    itemIds,
    userId,
    role,
  }: CancelOrderItemsCommand) {
    if (!([UserRole.ADMIN, UserRole.MOZO] as UserRole[]).includes(role))
      throw new ForbiddenException('Rol no autorizado para anular unidades');
    if (
      !reason?.trim() ||
      (itemIds && (!itemIds.length || new Set(itemIds).size !== itemIds.length))
    )
      throw new BadRequestException('Motivo o unidades inválidos');

    const result = await this.db.transaction(async (manager) => {
      const order = await manager.findOneBy(Order, { id: orderId });
      if (!order) throw new NotFoundException('Orden no encontrada');
      await lockOpenSession(manager, order.tableSessionId);
      const query = manager
        .getRepository(OrderItem)
        .createQueryBuilder('item')
        .where('item.orderId = :orderId', { orderId })
        .orderBy('item.id', 'ASC')
        .setLock('pessimistic_write');
      if (itemIds) query.andWhere('item.id IN (:...itemIds)', { itemIds });
      const items = await query.getMany();
      if (itemIds && items.length !== itemIds.length)
        throw new NotFoundException('Unidad de pedido no encontrada');
      const notCancelled = items
        .filter((item) => item.status !== OrderItemStatus.PENDING)
        .map(({ id, status }) => ({ id, status }));
      if (itemIds?.length === 1 && notCancelled.length)
        throw new ConflictException({
          message: 'La unidad ya no está pendiente',
          ...notCancelled[0],
        });
      const cancelled = items.filter(
        (item) => item.status === OrderItemStatus.PENDING,
      );
      const cancelledAt = new Date();
      for (const item of cancelled) {
        item.status = OrderItemStatus.CANCELLED;
        item.cancellationReason = reason.trim();
        item.cancelledAt = cancelledAt;
        item.cancelledByUserId = userId;
      }
      const saved = cancelled.length
        ? await manager.save(OrderItem, cancelled)
        : [];
      if (saved.length)
        await closeSessionIfResolved(manager, order.tableSessionId);
      return { saved, notCancelled };
    });
    for (const item of result.saved)
      await this.events?.itemCancelled(item.id, item.updatedAt);
    return {
      cancelledItemIds: result.saved.map(({ id }) => id),
      notCancelled: result.notCancelled,
    };
  }
}
