import { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { GetDashboardSummaryHandler } from './get-dashboard-summary.handler.js';

describe('GetDashboardSummaryHandler', () => {
  it('convierte los conteos de PostgreSQL y conserva el importe decimal exacto', async () => {
    const query = vi.fn().mockResolvedValue([
      {
        free: '4',
        occupied: '2',
        activeProducts: '11',
        pending: '3',
        deliveredToday: '7',
        salesCollectedToday: '90071992547409.91',
      },
    ]);
    const handler = new GetDashboardSummaryHandler({
      query,
    } as unknown as DataSource);
    await expect(handler.execute()).resolves.toEqual({
      tables: { free: 4, occupied: 2 },
      activeProducts: 11,
      orders: { pending: 3, deliveredToday: 7 },
      salesCollectedToday: '90071992547409.91',
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('propaga errores de consulta para que HTTP informe un fallo recuperable', async () => {
    const failure = new Error('database unavailable');
    const query = vi.fn().mockRejectedValue(failure);
    const handler = new GetDashboardSummaryHandler({
      query,
    } as unknown as DataSource);
    await expect(handler.execute()).rejects.toBe(failure);
  });
});
