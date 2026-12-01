import { Injectable } from '@nestjs/common';
import type { PaymentHistoryItemDto } from '@restaurante/contracts';
import { DataSource } from 'typeorm';
import { Payment } from '../../entities/payment.entity.js';

@Injectable()
export class ListPaymentHistoryService {
  constructor(private readonly db: DataSource) {}

  async list(): Promise<PaymentHistoryItemDto[]> {
    const payments = await this.db.getRepository(Payment).find({
      relations: { tableSessionCustomer: { tableSession: { table: true } } },
      order: { paidAt: 'DESC', id: 'DESC' },
    });
    return payments.map((payment) => ({
      id: payment.id,
      amount: payment.amount,
      method: payment.method,
      paidAt: payment.paidAt,
      tableNumber: payment.tableSessionCustomer.tableSession.table.number,
      customerName:
        payment.tableSessionCustomer.name ||
        `Cliente ${payment.tableSessionCustomer.sequence}`,
    }));
  }
}
