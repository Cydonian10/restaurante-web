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
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  DashboardProductPeriod,
  DashboardSummaryDto,
  DashboardTopProductsDto,
} from '@restaurante/contracts';
import { JwtAuthProvider } from '../auth/providers/jwt-auth.provider.js';
import { ListUsersAdminGuard } from '../users/guards/list-users-admin.guard.js';
import {
  DashboardSummaryResponseDto,
  DashboardTopProductsResponseDto,
} from './dashboard-swagger.dto.js';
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
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({
  description: 'Solo el rol ADMIN puede consultar el dashboard.',
})
@UseGuards(ListUsersAdminGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly queries: QueryBus) {}

  @Get('summary')
  @ApiOperation({ summary: 'Consultar el resumen operativo del restaurante' })
  @ApiOkResponse({ type: DashboardSummaryResponseDto })
  summary(): Promise<DashboardSummaryDto> {
    return this.queries.execute(new GetDashboardSummaryQuery());
  }

  @Get('top-products')
  @ApiOperation({
    summary:
      'Consultar los productos más entregados del periodo calendario de Lima',
  })
  @ApiQuery({
    name: 'period',
    enum: dashboardPeriods,
    required: false,
    default: 'WEEK',
    description: 'Semana (lunes a domingo), mes o año actual de Lima.',
  })
  @ApiOkResponse({ type: DashboardTopProductsResponseDto })
  @ApiBadRequestResponse({
    description: 'Periodo inválido; se admite WEEK, MONTH o YEAR.',
  })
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
