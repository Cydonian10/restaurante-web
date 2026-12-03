import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { DashboardSummaryDto } from '@restaurante/contracts';
import { environment } from '../../../environments/environment';

@Injectable()
export class Dashboard {
  readonly summary = httpResource<DashboardSummaryDto>(
    () => `${environment.api.replace(/\/$/, '')}/dashboard/summary`,
  );
}
