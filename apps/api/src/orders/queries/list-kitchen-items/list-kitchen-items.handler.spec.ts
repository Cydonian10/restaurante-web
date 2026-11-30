import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { ListKitchenItemsHandler } from './list-kitchen-items.handler.js';

describe('ListKitchenItemsHandler', () => {
  it('incluye el tipo de cada producto junto con los datos de la mesa', async () => {
    const builder = {
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      leftJoinAndMapOne: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      addOrderBy: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue([
        {
          id: 'item-1',
          productName: 'Lomo saltado',
          status: 'PENDING',
          product: { tipo: 'PLATO_FONDO', precio: '20.00' },
          order: {
            tableSession: { table: { number: 4, zone: { name: 'Terraza' } } },
            customer: { name: null, sequence: 2 },
          },
        },
        {
          id: 'item-2',
          productName: 'Chicha',
          status: 'READY',
          product: { tipo: 'BEBIDA' },
          order: {
            tableSession: { table: { number: 5, zone: { name: 'Salón' } } },
            customer: { name: 'Ana', sequence: 1 },
          },
        },
      ]),
    };
    const db = {
      getRepository: vi.fn(() => ({ createQueryBuilder: vi.fn(() => builder) })),
    } as unknown as DataSource;

    const result = await new ListKitchenItemsHandler(db).execute();

    expect(result).toEqual([
      {
        id: 'item-1', productName: 'Lomo saltado', status: 'PENDING',
        productType: 'PLATO_FONDO', tableNumber: 4, zoneName: 'Terraza',
        customerDisplayName: 'Cliente 2',
      },
      {
        id: 'item-2', productName: 'Chicha', status: 'READY',
        productType: 'BEBIDA', tableNumber: 5, zoneName: 'Salón',
        customerDisplayName: 'Ana',
      },
    ]);
  });
});
