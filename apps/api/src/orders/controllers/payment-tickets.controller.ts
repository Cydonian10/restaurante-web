import { Authenticate } from '@nestjs/authentication';
import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { OrdersGuard } from '../guards/orders.guard.js';
import { PaymentTicketService } from '../tickets/payment-ticket.service.js';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('payments')
export class PaymentTicketsController {
  constructor(private readonly tickets: PaymentTicketService) {}

  @Get(':paymentId/ticket')
  @UseGuards(OrdersGuard)
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="ticket.pdf"')
  @ApiProduces('application/pdf')
  @ApiOperation({ summary: 'Obtener el ticket PDF de un pago' })
  @ApiNotFoundResponse({ description: 'Pago no encontrado.' })
  async ticket(@Param('paymentId', ParseUUIDPipe) paymentId: string) {
    return new StreamableFile(await this.tickets.generate(paymentId));
  }
}
