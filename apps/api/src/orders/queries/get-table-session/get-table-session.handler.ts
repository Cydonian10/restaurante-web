import { NotFoundException } from '@nestjs/common';
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { DataSource, IsNull } from 'typeorm';
import { DiningTable } from '../../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../../dining/entities/table-session.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { ordersWithItems } from '../orders-query.js';
import { GetTableSessionQuery } from './get-table-session.query.js';

@QueryHandler(GetTableSessionQuery)
export class GetTableSessionHandler implements IQueryHandler<GetTableSessionQuery> {
  constructor(private readonly db: DataSource) {}

  async execute({ tableId }: GetTableSessionQuery) {
    const table = await this.db
      .getRepository(DiningTable)
      .findOneBy({ id: tableId, active: true });
    if (!table) throw new NotFoundException('Mesa no encontrada');
    const session = await this.db
      .getRepository(TableSession)
      .findOneBy({ tableId, closedAt: IsNull() });
    if (!session) return { tableId, session: null };

    const customers = await this.db.getRepository(TableSessionCustomer).find({
      where: { tableSessionId: session.id },
      order: { sequence: 'ASC' },
    });
    const orders = await ordersWithItems(this.db)
      .where('order.tableSessionId = :sessionId', { sessionId: session.id })
      .orderBy('order.createdAt', 'ASC')
      .addOrderBy('order.id', 'ASC')
      .addOrderBy('item.createdAt', 'ASC')
      .addOrderBy('item.id', 'ASC')
      .getMany();

    return {
      tableId,
      session: {
        id: session.id,
        openedAt: session.openedAt,
        customers: customers.map((customer) => {
          const customerOrders = orders.filter(
            (order) => order.customerId === customer.id,
          );
          const cents = customerOrders
            .flatMap((order) => order.items)
            .filter((item) => item.status !== OrderItemStatus.CANCELLED)
            .reduce((sum, item) => {
              const [whole, fraction = ''] = item.unitPrice.split('.');
              return (
                sum + BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
              );
            }, 0n);
          return {
            id: customer.id,
            sequence: customer.sequence,
            name: customer.name,
            displayName: customer.name || `Cliente ${customer.sequence}`,
            total: `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`,
            orders: customerOrders,
          };
        }),
      },
    };
  }
}
