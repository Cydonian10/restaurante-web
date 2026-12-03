import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ListUsersAdminGuard } from '../users/guards/list-users-admin.guard.js';
import { DashboardController } from './dashboard.controller.js';
import { GetDashboardSummaryHandler } from './queries/get-dashboard-summary/get-dashboard-summary.handler.js';

@Module({
  imports: [AuthModule],
  controllers: [DashboardController],
  providers: [ListUsersAdminGuard, GetDashboardSummaryHandler],
})
export class DashboardModule {}
