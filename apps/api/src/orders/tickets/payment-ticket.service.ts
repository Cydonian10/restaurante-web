import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { DiningTable } from '../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../dining/entities/table-session.entity.js';
import { Order } from '../entities/order.entity.js';
import { Payment } from '../entities/payment.entity.js';
import { TableSessionCustomer } from '../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../enums/order-item-status.enum.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';
import {
  createThermalTicketPdf,
  type ThermalTicketData,
} from './thermal-ticket-pdf.js';

@Injectable()
export class PaymentTicketService {
  constructor(private readonly db: DataSource) {}

  async generate(paymentId: string): Promise<Buffer> {
    const payment = await this.db
      .getRepository(Payment)
      .findOneBy({ id: paymentId });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    const customer = await this.db
      .getRepository(TableSessionCustomer)
      .findOneByOrFail({ id: payment.tableSessionCustomerId });
    const session = await this.db
      .getRepository(TableSession)
      .findOneByOrFail({ id: customer.tableSessionId });
    const table = await this.db
      .getRepository(DiningTable)
      .findOneByOrFail({ id: session.tableId });
    const orders = await this.db.getRepository(Order).find({
      where: { customerId: customer.id, tableSessionId: session.id },
      relations: { items: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });

    const groups = new Map<
      string,
      { name: string; quantity: number; cents: bigint }
    >();
    for (const item of orders.flatMap((order) => order.items)) {
      if (item.status !== OrderItemStatus.DELIVERED) continue;
      const [whole, fraction = ''] = item.unitPrice.split('.');
      const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
      const key = JSON.stringify([item.productName, item.unitPrice]);
      const group = groups.get(key) ?? {
        name: item.productName,
        quantity: 0,
        cents: 0n,
      };
      group.quantity++;
      group.cents += cents;
      groups.set(key, group);
    }
    const data: ThermalTicketData = {
      orderNumbers: orders.map((order) => order.id.slice(0, 8)),
      table: `Mesa ${table.number}`,
      date: new Intl.DateTimeFormat('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Lima',
      }).format(payment.paidAt),
      customer: customer.name || `Cliente ${customer.sequence}`,
      items: [...groups.values()].map(({ name, quantity, cents }) => ({
        name,
        quantity,
        amount: `S/ ${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`,
      })),
      total: `S/ ${payment.amount}`,
      paymentMethod:
        payment.method === PaymentMethod.CASH ? 'Efectivo' : 'Yape',
    };
    return createThermalTicketPdf(data);
  }
}
