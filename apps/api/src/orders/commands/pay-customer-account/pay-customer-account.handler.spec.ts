import { ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { TableSession } from '../../../dining/entities/table-session.entity.js';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { Order } from '../../entities/order.entity.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { PaymentMethod } from '../../enums/payment-method.enum.js';
import { PayCustomerAccountCommand } from './pay-customer-account.command.js';
import { PayCustomerAccountHandler } from './pay-customer-account.handler.js';

function fixture(statuses: OrderItemStatus[], prices: string[], existingPayment = false) {
  const session = { id: 'session', closedAt: null as Date | null };
  const customer = { id: 'customer', tableSessionId: 'session' };
  const orders = [{ id: 'order', tableSessionId: 'session', customerId: 'customer' }];
  const items = statuses.map((status, index) => ({
    id: `item-${index}`,
    orderId: 'order',
    status,
    unitPrice: prices[index],
  }));
  const payments: Partial<Payment>[] = existingPayment
    ? [{ id: 'payment', tableSessionCustomerId: 'customer', amount: '10.00' }]
    : [];
  const sessionRepo = { findOne: vi.fn().mockResolvedValue(session), findOneBy: vi.fn().mockResolvedValue(session) };
  const customerRepo = {
    findOneBy: vi.fn().mockResolvedValue(customer),
    findBy: vi.fn().mockResolvedValue([customer]),
  };
  const orderRepo = { findBy: vi.fn().mockResolvedValue(orders) };
  const itemRepo = { findBy: vi.fn().mockResolvedValue(items) };
  const paymentRepo = {
    findOneBy: vi.fn().mockImplementation(async () => payments[0] ?? null),
    findBy: vi.fn().mockImplementation(async () => payments),
  };
  const repositories = new Map<unknown, unknown>([
    [TableSession, sessionRepo],
    [TableSessionCustomer, customerRepo],
    [Order, orderRepo],
    [OrderItem, itemRepo],
    [Payment, paymentRepo],
  ]);
  const manager = {
    getRepository: vi.fn((entity) => repositories.get(entity)),
    save: vi.fn(async (entity, value) => {
      if (entity === Payment) {
        const saved = { id: 'payment-new', ...value };
        payments.push(saved);
        return saved;
      }
      if (entity === TableSession) Object.assign(session, value);
      return value;
    }),
  };
  const db = { transaction: vi.fn(async (action) => action(manager)) };
  const handler = new PayCustomerAccountHandler(db as never);
  const command = (
    role: UserRole = UserRole.MOZO,
    method: PaymentMethod = PaymentMethod.YAPE,
  ) =>
    new PayCustomerAccountCommand('session', 'customer', { method }, role);
  return { handler, command, db, manager, session, payments, paymentRepo };
}

describe('PayCustomerAccountHandler', () => {
  it('calcula el total en servidor, excluye anulados, registra un pago y cierra al resolver la atención', async () => {
    const f = fixture(
      [OrderItemStatus.DELIVERED, OrderItemStatus.DELIVERED, OrderItemStatus.CANCELLED],
      ['12.34', '0.66', '99.00'],
    );

    await expect(f.handler.execute(f.command())).resolves.toMatchObject({
      customerId: 'customer',
      paymentId: 'payment-new',
      amount: '13.00',
      method: PaymentMethod.YAPE,
      resolvedWithoutPayment: false,
    });
    expect(f.manager.save).toHaveBeenCalledWith(
      Payment,
      expect.objectContaining({ amount: '13.00', method: PaymentMethod.YAPE }),
    );
    expect(f.session.closedAt).toBeInstanceOf(Date);
  });

  it('rechaza roles distintos de ADMIN y MOZO antes de abrir transacción', async () => {
    const f = fixture([OrderItemStatus.DELIVERED], ['5.00']);
    await expect(f.handler.execute(f.command(UserRole.COCINA))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(f.db.transaction).not.toHaveBeenCalled();
  });

  it('rechaza el pago si alguna unidad está pendiente', async () => {
    const f = fixture(
      [OrderItemStatus.DELIVERED, OrderItemStatus.READY],
      ['5.00', '3.00'],
    );
    await expect(f.handler.execute(f.command())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(f.manager.save).not.toHaveBeenCalled();
  });

  it('rechaza un pago duplicado', async () => {
    const f = fixture([OrderItemStatus.DELIVERED], ['5.00'], true);
    await expect(f.handler.execute(f.command())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(f.manager.save).not.toHaveBeenCalled();
  });

  it('resuelve una cuenta anulada sin registrar pago y cierra la atención', async () => {
    const f = fixture([OrderItemStatus.CANCELLED], ['5.00']);
    await expect(f.handler.execute(f.command())).resolves.toMatchObject({
      amount: '0.00',
      paymentId: null,
      method: null,
      resolvedWithoutPayment: true,
    });
    expect(f.payments).toHaveLength(0);
    expect(f.manager.save).toHaveBeenCalledWith(TableSession, expect.objectContaining({
      closedAt: expect.any(Date),
    }));
  });
});
