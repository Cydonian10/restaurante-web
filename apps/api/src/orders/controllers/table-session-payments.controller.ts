import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { UserRole } from '../../users/enums/user-role.enum.js';
import { PayCustomerAccountCommand } from '../commands/pay-customer-account/pay-customer-account.command.js';
import {
  createCustomerPaymentSchema,
  type CreateCustomerPaymentDto,
} from '../dtos/order.dto.js';
import {
  CreateCustomerPaymentInputDto,
  CustomerPaymentResponseDto,
} from '../dtos/order-swagger.dto.js';
import { OrdersGuard } from '../guards/orders.guard.js';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('table-sessions/:id/customers')
export class TableSessionPaymentsController {
  constructor(private readonly commands: CommandBus) {}

  @Post(':customerId/payment')
  @UseGuards(OrdersGuard)
  @ApiOperation({ summary: 'Registrar el pago completo de una cuenta' })
  @ApiBody({ type: CreateCustomerPaymentInputDto })
  @ApiCreatedResponse({ type: CustomerPaymentResponseDto })
  @ApiBadRequestResponse({ description: 'Método de pago inválido.' })
  @ApiNotFoundResponse({ description: 'Atención o cliente no encontrado.' })
  @ApiConflictResponse({
    description: 'Cuenta pendiente, atención cerrada o pago duplicado.',
  })
  payCustomerAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body({ schema: createCustomerPaymentSchema }) body: CreateCustomerPaymentDto,
    @CurrentUser('role') role: UserRole,
  ) {
    return this.commands.execute(
      new PayCustomerAccountCommand(id, customerId, body, role),
    );
  }
}
