import { ConflictException, NotFoundException, Optional } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { Order } from '../../entities/order.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { lockOpenSession, saveOrderItems } from '../order-items.js';
import { AddOrderItemsCommand } from './add-order-items.command.js';
import { KitchenEvents } from '../../realtime/kitchen-events.service.js';

@CommandHandler(AddOrderItemsCommand)
export class AddOrderItemsHandler implements ICommandHandler<AddOrderItemsCommand> {
  constructor(
    private readonly db: DataSource,
    @Optional() private readonly events?: KitchenEvents,
  ) {}
  async execute(command: AddOrderItemsCommand) {
    const items = await this.db.transaction(async (manager) => {
      const order = await manager.findOneBy(Order, { id: command.orderId });
      if (!order) throw new NotFoundException('Orden no encontrada');
      await lockOpenSession(manager, order.tableSessionId);
      const payment = await manager.getRepository(Payment).findOneBy({
        tableSessionCustomerId: order.customerId,
      });
      if (payment)
        throw new ConflictException(
          'No se pueden agregar productos a una cuenta pagada',
        );
      return saveOrderItems(manager, order.id, command.items);
    });
    await this.events?.orderCreated(command.orderId);
    return items;
  }
}
