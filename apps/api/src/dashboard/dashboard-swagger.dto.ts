import { ApiProperty } from '@nestjs/swagger';
import type {
  DashboardProductPeriod,
  DashboardSummaryDto,
  DashboardTopProductDto,
  DashboardTopProductsDto,
} from '@restaurante/contracts';

class DashboardTablesResponseDto {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Mesas activas y disponibles sin atención abierta.',
  })
  free: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Mesas activas y disponibles con atención abierta.',
  })
  occupied: number;
}

class DashboardOrdersResponseDto {
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description:
      'Pedidos actuales con al menos una unidad pendiente, en preparación o lista.',
  })
  pending: number;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description:
      'Pedidos cuyas unidades no anuladas fueron entregadas hoy en Lima.',
  })
  deliveredToday: number;
}

export class DashboardSummaryResponseDto implements DashboardSummaryDto {
  @ApiProperty({ type: DashboardTablesResponseDto })
  tables: DashboardTablesResponseDto;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Productos disponibles y no dados de baja.',
  })
  activeProducts: number;

  @ApiProperty({ type: DashboardOrdersResponseDto })
  orders: DashboardOrdersResponseDto;

  @ApiProperty({
    example: '125.50',
    description:
      'Importe en soles de pagos cobrados hoy en Lima, con dos decimales.',
  })
  salesCollectedToday: string;
}

export class DashboardTopProductResponseDto implements DashboardTopProductDto {
  @ApiProperty({ format: 'uuid' })
  productId: string;

  @ApiProperty() productName: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  deliveredUnits: number;
}

export class DashboardTopProductsResponseDto implements DashboardTopProductsDto {
  @ApiProperty({ enum: ['WEEK', 'MONTH', 'YEAR'] })
  period: DashboardProductPeriod;

  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-11-30',
    description: 'Inicio inclusivo del periodo calendario de Lima.',
  })
  startDate: string;

  @ApiProperty({
    type: String,
    format: 'date',
    example: '2026-12-06',
    description: 'Fin inclusivo del periodo calendario de Lima.',
  })
  endDate: string;

  @ApiProperty({
    type: [DashboardTopProductResponseDto],
    maxItems: 10,
    description:
      'Productos ordenados por unidades entregadas, nombre e identificador.',
  })
  items: DashboardTopProductResponseDto[];
}
