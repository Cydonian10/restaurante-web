import { Optional } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { Order } from '../../entities/order.entity.js';
import { lockOpenSession, saveOrderItems } from '../order-items.js';
import { CreateOrderCommand } from './create-order.command.js';
import { KitchenEvents } from '../../realtime/kitchen-events.service.js';

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<CreateOrderCommand> {
  constructor(
    private readonly db: DataSource,
    @Optional() private readonly events?: KitchenEvents,
  ) {}
  async execute(command: CreateOrderCommand) {
    const created = await this.db.transaction(async manager => {
      await lockOpenSession(manager, command.tableSessionId);
      const latest = await manager.getRepository(TableSessionCustomer).findOne({
        where: { tableSessionId: command.tableSessionId },
        order: { sequence: 'DESC' },
      });
      const customer = await manager.save(TableSessionCustomer, {
        tableSessionId: command.tableSessionId,
        sequence: (latest?.sequence ?? 0) + 1,
        name: null,
      });
      const order = await manager.save(Order, {
        tableSessionId: command.tableSessionId,
        customerId: customer.id,
      });
      const items = await saveOrderItems(manager, order.id, command.items);
      return { ...order, items };
    });
    await this.events?.orderCreated(created.id);
    return created;
  }
}
