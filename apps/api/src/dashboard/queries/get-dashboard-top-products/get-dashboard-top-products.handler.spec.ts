import { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { GetDashboardTopProductsHandler } from './get-dashboard-top-products.handler.js';
import { GetDashboardTopProductsQuery } from './get-dashboard-top-products.query.js';

describe('GetDashboardTopProductsHandler', () => {
  it.each(['WEEK', 'MONTH', 'YEAR'] as const)(
    'consulta %s y conserva las fechas locales y el orden del ranking',
    async (period) => {
      const query = vi.fn().mockResolvedValue([
        {
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          productId: 'a',
          productName: 'Menú',
          deliveredUnits: '20',
        },
        {
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          productId: 'b',
          productName: 'Postre',
          deliveredUnits: '3',
        },
      ]);
      const handler = new GetDashboardTopProductsHandler({
        query,
      } as unknown as DataSource);
      await expect(
        handler.execute(new GetDashboardTopProductsQuery(period)),
      ).resolves.toEqual({
        period,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        items: [
          { productId: 'a', productName: 'Menú', deliveredUnits: 20 },
          { productId: 'b', productName: 'Postre', deliveredUnits: 3 },
        ],
      });
      expect(query).toHaveBeenCalledWith(expect.any(String), [period]);
    },
  );

  it('devuelve una lista vacía conservando los límites del periodo sin entregas', async () => {
    const query = vi
      .fn()
      .mockResolvedValue([
        {
          startDate: '2026-11-30',
          endDate: '2026-12-06',
          productId: null,
          productName: null,
          deliveredUnits: null,
        },
      ]);
    const handler = new GetDashboardTopProductsHandler({
      query,
    } as unknown as DataSource);
    await expect(
      handler.execute(new GetDashboardTopProductsQuery('WEEK')),
    ).resolves.toEqual({
      period: 'WEEK',
      startDate: '2026-11-30',
      endDate: '2026-12-06',
      items: [],
    });
  });

  it('propaga el error de base de datos', async () => {
    const error = new Error('database unavailable');
    const handler = new GetDashboardTopProductsHandler({
      query: vi.fn().mockRejectedValue(error),
    } as unknown as DataSource);
    await expect(
      handler.execute(new GetDashboardTopProductsQuery('YEAR')),
    ).rejects.toBe(error);
  });
});
