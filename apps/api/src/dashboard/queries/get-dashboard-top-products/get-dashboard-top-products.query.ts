import type { DashboardProductPeriod } from '@restaurante/contracts';

export class GetDashboardTopProductsQuery {
  constructor(readonly period: DashboardProductPeriod) {}
}
