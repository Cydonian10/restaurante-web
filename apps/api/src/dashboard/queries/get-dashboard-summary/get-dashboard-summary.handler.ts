import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import type { DashboardSummaryDto } from '@restaurante/contracts';
import { DataSource } from 'typeorm';
import { GetDashboardSummaryQuery } from './get-dashboard-summary.query.js';

interface SummaryRow {
  free: string;
  occupied: string;
  activeProducts: string;
  pending: string;
  deliveredToday: string;
  salesCollectedToday: string;
}

@QueryHandler(GetDashboardSummaryQuery)
export class GetDashboardSummaryHandler implements IQueryHandler<GetDashboardSummaryQuery> {
  constructor(private readonly db: DataSource) {}

  async execute(): Promise<DashboardSummaryDto> {
    // One statement gives all metrics the same database snapshot and Lima day.
    const [row] = (await this.db.query(`
      WITH bounds AS (
        SELECT
          date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')
            AT TIME ZONE 'America/Lima' AS start_at,
          (date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima')
            + INTERVAL '1 day') AT TIME ZONE 'America/Lima' AS end_at
      )
      SELECT
        (SELECT COUNT(*) FROM dining_tables t
          WHERE t.active AND NOT t.out_of_service
            AND NOT EXISTS (SELECT 1 FROM table_sessions s
              WHERE s.table_id = t.id AND s.closed_at IS NULL)) AS "free",
        (SELECT COUNT(*) FROM dining_tables t
          WHERE t.active AND NOT t.out_of_service
            AND EXISTS (SELECT 1 FROM table_sessions s
              WHERE s.table_id = t.id AND s.closed_at IS NULL)) AS "occupied",
        (SELECT COUNT(*) FROM products p
          WHERE p.disponible AND p.deleted_at IS NULL) AS "activeProducts",
        (SELECT COUNT(*) FROM orders o
          INNER JOIN table_sessions s ON s.id = o.table_session_id
          WHERE s.closed_at IS NULL AND EXISTS (
            SELECT 1 FROM order_items i WHERE i.order_id = o.id
              AND i.status IN ('PENDING', 'IN_PREPARATION', 'READY')
          )) AS "pending",
        (SELECT COUNT(*) FROM orders o CROSS JOIN bounds b
          WHERE EXISTS (
            SELECT 1 FROM order_items i WHERE i.order_id = o.id
              AND i.status = 'DELIVERED'
          ) AND NOT EXISTS (
            SELECT 1 FROM order_items i WHERE i.order_id = o.id
              AND i.status <> 'CANCELLED'
              AND (i.status <> 'DELIVERED' OR i.delivered_at < b.start_at
                OR i.delivered_at >= b.end_at OR i.delivered_at IS NULL)
          )) AS "deliveredToday",
        (SELECT COALESCE(SUM(p.amount), 0.00)::text FROM payments p CROSS JOIN bounds b
          WHERE p.paid_at >= b.start_at AND p.paid_at < b.end_at) AS "salesCollectedToday"
    `)) as SummaryRow[];

    return {
      tables: { free: Number(row.free), occupied: Number(row.occupied) },
      activeProducts: Number(row.activeProducts),
      orders: {
        pending: Number(row.pending),
        deliveredToday: Number(row.deliveredToday),
      },
      salesCollectedToday: row.salesCollectedToday,
    };
  }
}
