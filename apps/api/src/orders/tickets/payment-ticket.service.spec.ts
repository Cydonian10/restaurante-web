import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { DiningTable } from '../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../dining/entities/table-session.entity.js';
import { Order } from '../entities/order.entity.js';
import { Payment } from '../entities/payment.entity.js';
import { TableSessionCustomer } from '../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../enums/order-item-status.enum.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';
import { PaymentTicketService } from './payment-ticket.service.js';
import { createThermalTicketPdf } from './thermal-ticket-pdf.js';

vi.mock('./thermal-ticket-pdf.js', () => ({
  createThermalTicketPdf: vi.fn().mockResolvedValue(Buffer.from('pdf')),
}));

describe('PaymentTicketService', () => {
  it('uses the paid customer and groups only delivered items with exact amounts', async () => {
    const repositories = new Map<unknown, object>([
      [
        Payment,
        {
          findOneBy: vi.fn().mockResolvedValue({
            tableSessionCustomerId: 'customer',
            amount: '48.00',
            method: PaymentMethod.CASH,
            paidAt: new Date('2026-12-01T18:56:00Z'),
          }),
        },
      ],
      [
        TableSessionCustomer,
        {
          findOneByOrFail: vi.fn().mockResolvedValue({
            id: 'customer',
            tableSessionId: 'session',
            name: null,
            sequence: 2,
          }),
        },
      ],
      [
        TableSession,
        {
          findOneByOrFail: vi
            .fn()
            .mockResolvedValue({ tableId: 'table', closedAt: new Date() }),
        },
      ],
      [
        DiningTable,
        { findOneByOrFail: vi.fn().mockResolvedValue({ number: 4 }) },
      ],
      [
        Order,
        {
          find: vi.fn().mockResolvedValue([
            {
              id: '12345678-abcd',
              items: [
                {
                  productName: 'Ají',
                  unitPrice: '24.00',
                  status: OrderItemStatus.DELIVERED,
                },
                {
                  productName: 'Ají',
                  unitPrice: '24.00',
                  status: OrderItemStatus.DELIVERED,
                },
                {
                  productName: 'Anulado',
                  unitPrice: '5.00',
                  status: OrderItemStatus.CANCELLED,
                },
              ],
            },
          ]),
        },
      ],
    ]);
    const db = {
      getRepository: vi.fn((entity: unknown) => repositories.get(entity)),
    } as unknown as DataSource;
    await expect(
      new PaymentTicketService(db).generate('payment'),
    ).resolves.toEqual(Buffer.from('pdf'));
    expect(createThermalTicketPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        orderNumbers: ['12345678'],
        table: 'Mesa 4',
        customer: 'Cliente 2',
        total: 'S/ 48.00',
        paymentMethod: 'Efectivo',
        items: [{ name: 'Ají', quantity: 2, amount: 'S/ 48.00' }],
      }),
    );
  });

  it('rejects an unknown payment', async () => {
    const db = {
      getRepository: vi
        .fn()
        .mockReturnValue({ findOneBy: vi.fn().mockResolvedValue(null) }),
    } as unknown as DataSource;
    await expect(
      new PaymentTicketService(db).generate('missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
