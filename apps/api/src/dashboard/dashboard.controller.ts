import { Authenticate } from '@nestjs/authentication';
import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseEnumPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  DashboardProductPeriod,
  DashboardSummaryDto,
  DashboardTopProductsDto,
} from '@restaurante/contracts';
import { JwtAuthProvider } from '../auth/providers/jwt-auth.provider.js';
import { ListUsersAdminGuard } from '../users/guards/list-users-admin.guard.js';
import { GetDashboardSummaryQuery } from './queries/get-dashboard-summary/get-dashboard-summary.query.js';
import { GetDashboardTopProductsQuery } from './queries/get-dashboard-top-products/get-dashboard-top-products.query.js';

const dashboardPeriods = {
  WEEK: 'WEEK',
  MONTH: 'MONTH',
  YEAR: 'YEAR',
} as const;

@ApiTags('Dashboard')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@UseGuards(ListUsersAdminGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly queries: QueryBus) {}

  @Get('summary')
  summary(): Promise<DashboardSummaryDto> {
    return this.queries.execute(new GetDashboardSummaryQuery());
  }

  @Get('top-products')
  topProducts(
    @Query(
      'period',
      new DefaultValuePipe('WEEK'),
      new ParseEnumPipe(dashboardPeriods),
    )
    period: DashboardProductPeriod,
  ): Promise<DashboardTopProductsDto> {
    return this.queries.execute(new GetDashboardTopProductsQuery(period));
  }
}
