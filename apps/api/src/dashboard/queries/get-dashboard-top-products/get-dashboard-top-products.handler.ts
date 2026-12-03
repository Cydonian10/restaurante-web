import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import type { DashboardTopProductsDto } from '@restaurante/contracts';
import { DataSource } from 'typeorm';
import { GetDashboardTopProductsQuery } from './get-dashboard-top-products.query.js';

interface TopProductRow {
  startDate: string;
  endDate: string;
  productId: string | null;
  productName: string | null;
  deliveredUnits: string | null;
}

@QueryHandler(GetDashboardTopProductsQuery)
export class GetDashboardTopProductsHandler implements IQueryHandler<GetDashboardTopProductsQuery> {
  constructor(private readonly db: DataSource) {}

  async execute(
    query: GetDashboardTopProductsQuery,
  ): Promise<DashboardTopProductsDto> {
    const rows = (await this.db.query(
      `
      WITH local_period AS (
        SELECT date_trunc(
          CASE $1::text WHEN 'WEEK' THEN 'week' WHEN 'MONTH' THEN 'month' ELSE 'year' END,
          CURRENT_TIMESTAMP AT TIME ZONE 'America/Lima'
        ) AS local_start
      ), bounds AS (
        SELECT local_start,
          local_start + CASE $1::text
            WHEN 'WEEK' THEN INTERVAL '1 week'
            WHEN 'MONTH' THEN INTERVAL '1 month'
            ELSE INTERVAL '1 year'
          END AS local_end
        FROM local_period
      ), ranked AS (
        SELECT p.id AS product_id, p.nombre AS product_name, COUNT(*) AS delivered_units
        FROM order_items i
        INNER JOIN products p ON p.id = i.product_id
        CROSS JOIN bounds b
        WHERE i.status = 'DELIVERED'
          AND p.tipo IN ('PLATO_FONDO', 'MENU', 'POSTRE')
          AND i.delivered_at >= b.local_start AT TIME ZONE 'America/Lima'
          AND i.delivered_at < b.local_end AT TIME ZONE 'America/Lima'
        GROUP BY p.id, p.nombre
        ORDER BY delivered_units DESC, p.nombre ASC, p.id ASC
        LIMIT 10
      )
      SELECT to_char(b.local_start, 'YYYY-MM-DD') AS "startDate",
        to_char(b.local_end - INTERVAL '1 day', 'YYYY-MM-DD') AS "endDate",
        r.product_id AS "productId", r.product_name AS "productName",
        r.delivered_units AS "deliveredUnits"
      FROM bounds b LEFT JOIN ranked r ON TRUE
      ORDER BY r.delivered_units DESC NULLS LAST, r.product_name ASC, r.product_id ASC
      `,
      [query.period],
    )) as TopProductRow[];

    return {
      period: query.period,
      startDate: rows[0].startDate,
      endDate: rows[0].endDate,
      items: rows.flatMap((row) =>
        row.productId === null ||
        row.productName === null ||
        row.deliveredUnits === null
          ? []
          : [
              {
                productId: row.productId,
                productName: row.productName,
                deliveredUnits: Number(row.deliveredUnits),
              },
            ],
      ),
    };
  }
}
