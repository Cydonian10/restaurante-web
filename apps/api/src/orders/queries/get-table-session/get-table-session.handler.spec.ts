import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { DiningTable } from '../../../dining/entities/dining-table.entity.js';
import { TableSession } from '../../../dining/entities/table-session.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { GetTableSessionHandler } from './get-table-session.handler.js';
import { GetTableSessionQuery } from './get-table-session.query.js';

describe('GetTableSessionHandler', () => {
  const table = { findOneBy: vi.fn() };
  const session = { findOneBy: vi.fn() };
  const customers = { find: vi.fn() };
  const payments = { findBy: vi.fn().mockResolvedValue([]) };
  const builder = {
    leftJoinAndSelect: vi.fn(),
    leftJoinAndMapOne: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    addOrderBy: vi.fn(),
    getMany: vi.fn(),
  };
  const db = {
    getRepository: vi.fn((entity) =>
      entity === DiningTable
        ? table
        : entity === TableSession
          ? session
          : entity === TableSessionCustomer
            ? customers
            : entity === Payment
              ? payments
            : { createQueryBuilder: () => builder },
    ),
  };
  const handler = new GetTableSessionHandler(db as unknown as DataSource);
  beforeEach(() => {
    vi.resetAllMocks();
    for (const key of [
      'leftJoinAndSelect',
      'leftJoinAndMapOne',
      'where',
      'orderBy',
      'addOrderBy',
    ] as const)
      builder[key].mockReturnValue(builder);
  });
  it('rechaza una mesa inexistente', async () => {
    table.findOneBy.mockResolvedValue(null);
    await expect(
      handler.execute(new GetTableSessionQuery('mesa')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('devuelve atención nula cuando la mesa está libre', async () => {
    table.findOneBy.mockResolvedValue({ id: 'mesa' });
    session.findOneBy.mockResolvedValue(null);
    await expect(
      handler.execute(new GetTableSessionQuery('mesa')),
    ).resolves.toEqual({ tableId: 'mesa', session: null });
  });
  it('agrupa clientes y suma importes exactos excluyendo cancelados', async () => {
    table.findOneBy.mockResolvedValue({ id: 'mesa' });
    session.findOneBy.mockResolvedValue({ id: 's', openedAt: 'fecha' });
    customers.find.mockResolvedValue([
      { id: 'a', sequence: 1, name: null },
      { id: 'b', sequence: 2, name: 'Ana' },
    ]);
    payments.findBy.mockResolvedValue([]);
    builder.getMany.mockResolvedValue([
      {
        customerId: 'a',
        items: [
          { unitPrice: '90071992547409.91', status: 'PENDING' },
          { unitPrice: '0.09', status: 'DELIVERED' },
          { unitPrice: '99.00', status: 'CANCELLED' },
        ],
      },
      { customerId: 'b', items: [{ unitPrice: '1.25', status: 'PENDING' }] },
    ]);
    const result = await handler.execute(new GetTableSessionQuery('mesa'));
    expect(
      result.session?.customers.map(({ displayName, total }) => ({
        displayName,
        total,
      })),
    ).toEqual([
      { displayName: 'Cliente 1', total: '90071992547410.00' },
      { displayName: 'Ana', total: '1.25' },
    ]);
  });
});
