import { ExecutionContext } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { ListUsersAdminGuard } from '../../../users/guards/list-users-admin.guard.js';
import { Payment } from '../../entities/payment.entity.js';
import { PaymentMethod } from '../../enums/payment-method.enum.js';
import { ListPaymentHistoryService } from './list-payment-history.service.js';

describe('ListPaymentHistoryService', () => {
  it('returns payment details including closed sessions in descending date order', async () => {
    const paidAt = new Date('2026-12-01T18:00:00Z');
    const find = vi
      .fn()
      .mockResolvedValue([
        {
          id: 'payment',
          paidAt,
          amount: '8.00',
          method: PaymentMethod.YAPE,
          tableSessionCustomer: {
            name: null,
            sequence: 2,
            tableSession: { closedAt: paidAt, table: { number: 4 } },
          },
        },
      ]);
    const getRepository = vi.fn().mockReturnValue({ find });
    const history = await new ListPaymentHistoryService({
      getRepository,
    } as unknown as DataSource).list();
    expect(getRepository).toHaveBeenCalledWith(Payment);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ order: { paidAt: 'DESC', id: 'DESC' } }),
    );
    expect(history).toEqual([
      {
        id: 'payment',
        paidAt,
        amount: '8.00',
        method: 'YAPE',
        tableNumber: 4,
        customerName: 'Cliente 2',
      },
    ]);
  });

  it.each(Object.values(UserRole))('only permits ADMIN for role %s', (role) => {
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    } as unknown as ExecutionContext;
    expect(new ListUsersAdminGuard().canActivate(context)).toBe(
      role === UserRole.ADMIN,
    );
  });
});
