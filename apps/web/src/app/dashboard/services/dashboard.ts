import { httpResource } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import type { DashboardProductPeriod, DashboardSummaryDto, DashboardTopProductsDto } from '@restaurante/contracts';
import { environment } from '../../../environments/environment';

@Injectable()
export class Dashboard {
  readonly period = signal<DashboardProductPeriod>('WEEK');
  readonly summary = httpResource<DashboardSummaryDto>(
    () => `${environment.api.replace(/\/$/, '')}/dashboard/summary`,
  );
  readonly topProducts = httpResource<DashboardTopProductsDto>(() => ({
    url: `${environment.api.replace(/\/$/, '')}/dashboard/top-products`,
    params: { period: this.period() },
  }));

  refresh(): void {
    this.summary.reload();
    this.topProducts.reload();
  }
}
