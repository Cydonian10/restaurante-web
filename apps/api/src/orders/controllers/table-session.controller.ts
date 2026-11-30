import { Authenticate } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Post,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { CreateTableOrderCommand } from '../commands/create-table-order/create-table-order.command.js';
import {
  createTableOrderSchema,
  type CreateTableOrderDto,
} from '../dtos/order.dto.js';
import { OrdersGuard } from '../guards/orders.guard.js';
import {
  CreateTableOrderInputDto,
  CreateTableOrderResponseDto,
  TableSessionDetailResponseDto,
} from '../dtos/order-swagger.dto.js';
import { OrdersReadGuard } from '../guards/orders-read.guard.js';
import { GetTableSessionQuery } from '../queries/get-table-session/get-table-session.query.js';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('dining/tables')
export class TableSessionController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get(':id/session')
  @UseGuards(OrdersReadGuard)
  @ApiOperation({
    summary:
      'Consultar la atención abierta y los pedidos por cliente de una mesa',
  })
  @ApiOkResponse({
    type: TableSessionDetailResponseDto,
    description: 'La atención es null si la mesa está libre.',
  })
  @ApiBadRequestResponse({ description: 'Identificador inválido.' })
  @ApiNotFoundResponse({ description: 'Mesa inexistente o inactiva.' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.queries.execute(new GetTableSessionQuery(id));
  }
  @Post(':id/orders')
  @UseGuards(OrdersGuard)
  @ApiOperation({ summary: 'Registrar pedido por cliente en la mesa' })
  @ApiBody({ type: CreateTableOrderInputDto })
  @ApiCreatedResponse({ type: CreateTableOrderResponseDto })
  @ApiBadRequestResponse({
    description: 'Datos, cliente o selecciones inválidas.',
  })
  @ApiNotFoundResponse({ description: 'Mesa o instantánea inexistente.' })
  @ApiConflictResponse({
    description: 'Producto o selección ya no disponible.',
  })
  createOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: createTableOrderSchema }) body: CreateTableOrderDto,
  ) {
    return this.commands.execute(new CreateTableOrderCommand(id, body));
  }
}
