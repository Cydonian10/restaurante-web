import { Authenticate, CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { UserRole } from '../../users/enums/user-role.enum.js';
import { AdvanceOrderItemCommand } from '../commands/advance-order-item/advance-order-item.command.js';
import {
  advanceOrderItemSchema,
  type AdvanceOrderItemDto,
} from '../dtos/order.dto.js';
import {
  AdvanceOrderItemInputDto,
  KitchenItemResponseDto,
  OrderItemResponseDto,
} from '../dtos/order-swagger.dto.js';
import { KitchenGuard } from '../guards/kitchen.guard.js';
import { OrdersReadGuard } from '../guards/orders-read.guard.js';
import { ListKitchenItemsQuery } from '../queries/list-kitchen-items/list-kitchen-items.query.js';

@ApiTags('Cocina')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('kitchen')
export class KitchenController {
  constructor(
    private readonly queries: QueryBus,
    private readonly commands: CommandBus,
  ) {}

  @Get('items')
  @UseGuards(KitchenGuard)
  @ApiOperation({
    summary: 'Consultar las unidades de las atenciones abiertas',
  })
  @ApiOkResponse({ type: [KitchenItemResponseDto] })
  list() {
    return this.queries.execute(new ListKitchenItemsQuery());
  }

  @Patch('items/:id/status')
  @UseGuards(OrdersReadGuard)
  @ApiOperation({ summary: 'Avanzar una unidad al siguiente estado' })
  @ApiBody({ type: AdvanceOrderItemInputDto })
  @ApiOkResponse({ type: OrderItemResponseDto })
  @ApiBadRequestResponse({ description: 'Identificador o estado inválido.' })
  @ApiNotFoundResponse({ description: 'Unidad no encontrada.' })
  @ApiConflictResponse({
    description: 'Transición inválida o atención cerrada.',
  })
  advance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: advanceOrderItemSchema }) body: AdvanceOrderItemDto,
    @CurrentUser('role') role: UserRole,
  ) {
    return this.commands.execute(
      new AdvanceOrderItemCommand(id, body.status, role),
    );
  }
}
