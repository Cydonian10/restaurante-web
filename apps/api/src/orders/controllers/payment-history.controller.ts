import { Authenticate } from '@nestjs/authentication';
import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { PaymentHistoryItemDto } from '@restaurante/contracts';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { ListUsersAdminGuard } from '../../users/guards/list-users-admin.guard.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';
import { ListPaymentHistoryService } from '../queries/list-payment-history/list-payment-history.service.js';

class PaymentHistoryItem implements PaymentHistoryItemDto {
  @ApiProperty() id: string;
  @ApiProperty() amount: string;
  @ApiProperty({ enum: PaymentMethod }) method: PaymentMethod;
  @ApiProperty() paidAt: Date;
  @ApiProperty() tableNumber: number;
  @ApiProperty() customerName: string;
}

@ApiTags('Órdenes')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('payments')
export class PaymentHistoryController {
  constructor(private readonly history: ListPaymentHistoryService) {}

  @Get()
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({ summary: 'Consultar el historial de pagos' })
  @ApiOkResponse({ type: PaymentHistoryItem, isArray: true })
  list() {
    return this.history.list();
  }
}
