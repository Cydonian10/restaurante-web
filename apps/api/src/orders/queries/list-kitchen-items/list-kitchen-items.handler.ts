import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { OrderItem } from '../../entities/order-item.entity.js';
import { MenuSelection } from '../../entities/menu-selection.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { ListKitchenItemsQuery } from './list-kitchen-items.query.js';

@QueryHandler(ListKitchenItemsQuery)
export class ListKitchenItemsHandler implements IQueryHandler<ListKitchenItemsQuery> {
  constructor(private readonly db: DataSource) {}

  async execute(filter?: { orderId?: string; itemId?: string }) {
    const query = this.db
      .getRepository(OrderItem)
      .createQueryBuilder('item')
      .innerJoinAndSelect('item.order', 'order')
      .innerJoinAndSelect('order.tableSession', 'session')
      .innerJoinAndSelect('session.table', 'table')
      .innerJoinAndSelect('table.zone', 'zone')
      .innerJoinAndSelect('order.customer', 'customer')
      .innerJoinAndSelect('item.product', 'product')
      .leftJoinAndMapOne(
        'item.menuSelection',
        MenuSelection,
        'selection',
        'selection.orderItemId = item.id',
      )
      .where('session.closedAt IS NULL')
      .andWhere('item.status != :cancelled', {
        cancelled: OrderItemStatus.CANCELLED,
      })
      .orderBy('item.createdAt', 'ASC')
      .addOrderBy('item.id', 'ASC');
    if (filter?.orderId) query.andWhere('item.orderId = :orderId', { orderId: filter.orderId });
    if (filter?.itemId) query.andWhere('item.id = :itemId', { itemId: filter.itemId });
    const items = await query.getMany();

    return items.map((item) => {
      const { order, product, ...unit } = item;
      return {
        ...unit,
        productType: product.tipo,
        tableNumber: order.tableSession.table.number,
        zoneName: order.tableSession.table.zone.name,
        customerDisplayName:
          order.customer.name || `Cliente ${order.customer.sequence}`,
      };
    });
  }
}
