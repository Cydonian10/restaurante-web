import { Authenticate } from '@nestjs/authentication';
import { Controller, Get, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { DashboardSummaryDto } from '@restaurante/contracts';
import { JwtAuthProvider } from '../auth/providers/jwt-auth.provider.js';
import { ListUsersAdminGuard } from '../users/guards/list-users-admin.guard.js';
import { GetDashboardSummaryQuery } from './queries/get-dashboard-summary/get-dashboard-summary.query.js';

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
}
