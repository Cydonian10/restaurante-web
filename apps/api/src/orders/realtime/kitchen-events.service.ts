import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Order } from '../entities/order.entity.js';
import { ListKitchenItemsHandler } from '../queries/list-kitchen-items/list-kitchen-items.handler.js';
import { KitchenGateway } from './kitchen.gateway.js';

@Injectable()
export class KitchenEvents {
  private readonly logger = new Logger(KitchenEvents.name);

  constructor(
    private readonly db: DataSource,
    private readonly kitchenItems: ListKitchenItemsHandler,
    private readonly gateway: KitchenGateway,
  ) {}

  async orderCreated(orderId: string): Promise<void> {
    try {
      const [order, items] = await Promise.all([
        this.db.getRepository(Order).findOneBy({ id: orderId }),
        this.kitchenItems.execute({ orderId }),
      ]);
      if (order)
        await this.gateway.broadcast('order.created', {
          ...order,
          items,
        });
    } catch (error) {
      this.logger.error('No se pudo publicar el pedido de cocina', error);
    }
  }

  async itemStatusChanged(itemId: string): Promise<void> {
    try {
      const [item] = await this.kitchenItems.execute({ itemId });
      if (item) await this.gateway.broadcast('order.item.status-changed', item);
    } catch (error) {
      this.logger.error('No se pudo publicar el estado del plato', error);
    }
  }

  async itemCancelled(itemId: string, updatedAt: Date): Promise<void> {
    try {
      await this.gateway.broadcast('order.item.cancelled', {
        id: itemId,
        updatedAt,
      });
    } catch (error) {
      this.logger.error('No se pudo publicar la anulación del plato', error);
    }
  }
}
