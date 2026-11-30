import { Authenticate } from '@nestjs/authentication';
import { Controller, Post, UseGuards } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { CreateCatalogSnapshotCommand } from '../commands/create-catalog-snapshot/create-catalog-snapshot.command.js';
import { CatalogSnapshotResponseDto } from '../dtos/order-swagger.dto.js';
import { OrdersGuard } from '../guards/orders.guard.js';

@ApiTags('Órdenes')
@ApiBearerAuth()
@Authenticate({ providers: [JwtAuthProvider] })
@UseGuards(OrdersGuard)
@ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
@ApiForbiddenResponse({ description: 'Rol no autorizado.' })
@Controller('order-catalog-snapshots')
export class CatalogSnapshotController {
  constructor(private readonly commands: CommandBus) {}
  @Post()
  @ApiOperation({
    summary: 'Crear instantánea verificable de precios para un pedido',
  })
  @ApiCreatedResponse({ type: CatalogSnapshotResponseDto })
  create() {
    return this.commands.execute(new CreateCatalogSnapshotCommand());
  }
}
