import { Authenticate, CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiConflictResponse,
  ApiOkResponse,
  ApiNotFoundResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PublicUser } from '../../auth/dtos/public-user.dto.js';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { CreateUserCommand } from '../commands/create-user/create-user.command.js';
import {
  createUserSchema,
  type CreateUserDto,
} from '../dtos/create-user.dto.js';
import {
  DEFAULT_USERS_LIMIT,
  DEFAULT_USERS_PAGE,
  ListUsersResponseDto,
  listUsersSchema,
  MAX_USERS_LIMIT,
  type ListUsersDto,
} from '../dtos/list-users.dto.js';
import { UserRole } from '../enums/user-role.enum.js';
import { ListUsersAdminGuard } from '../guards/list-users-admin.guard.js';
import { ListUsersQuery } from '../queries/list-users/list-users.query.js';
import { GetAdminUserQuery } from '../queries/get-admin-user/get-admin-user.query.js';
import { AdminUserDetailDto } from '../dtos/admin-user-detail.dto.js';
import { UpdateUserCommand } from '../commands/update-user/update-user.command.js';
import {
  updateUserSchema,
  type UpdateUserDto,
} from '../dtos/update-user.dto.js';
import { SetUserActivityCommand } from '../commands/set-user-activity/set-user-activity.command.js';
import {
  setUserActivitySchema,
  type SetUserActivityDto,
} from '../dtos/set-user-activity.dto.js';
import { SetUserPasswordCommand } from '../commands/set-user-password/set-user-password.command.js';
import {
  setUserPasswordSchema,
  type SetUserPasswordDto,
} from '../dtos/set-user-password.dto.js';

@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly commands: CommandBus,
    private readonly queries: QueryBus,
  ) {}

  @Get()
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({ summary: 'Listar usuarios (solo administradores)' })
  @ApiQuery({
    name: 'page',
    required: false,
    schema: { type: 'integer', minimum: 1, default: DEFAULT_USERS_PAGE },
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: {
      type: 'integer',
      minimum: 1,
      maximum: MAX_USERS_LIMIT,
      default: DEFAULT_USERS_LIMIT,
    },
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description:
      'Busca por nombre, apellido, nombre completo o correo, sin distinguir mayúsculas.',
  })
  @ApiQuery({ name: 'role', enum: UserRole, required: false })
  @ApiQuery({ name: 'emailVerified', type: Boolean, required: false })
  @ApiOkResponse({
    type: ListUsersResponseDto,
    description: 'Página de usuarios. Fuera de rango, items está vacío.',
  })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  list(@Query({ schema: listUsersSchema }) query: ListUsersDto) {
    return this.queries.execute(new ListUsersQuery(query));
  }

  @Get(':id')
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({ summary: 'Consultar un usuario (solo administradores)' })
  @ApiOkResponse({ type: AdminUserDetailDto })
  @ApiBadRequestResponse({ description: 'Identificador inválido.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.' })
  getAdmin(@Param('id', ParseUUIDPipe) id: string) {
    return this.queries.execute(new GetAdminUserQuery(id));
  }

  @Put(':id')
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({ summary: 'Editar un usuario (solo administradores)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'email', 'role'],
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 120 },
        email: { type: 'string', format: 'email' },
        role: { type: 'string', enum: Object.values(UserRole) },
        lastName: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          nullable: true,
        },
        phone: { type: 'string', minLength: 1, maxLength: 30, nullable: true },
        document: {
          type: 'string',
          minLength: 1,
          maxLength: 50,
          nullable: true,
        },
        birthDate: { type: 'string', format: 'date', nullable: true },
        residence: {
          type: 'string',
          minLength: 1,
          maxLength: 200,
          nullable: true,
        },
      },
    },
  })
  @ApiOkResponse({ type: AdminUserDetailDto })
  @ApiBadRequestResponse({ description: 'Identificador o datos inválidos.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.' })
  @ApiConflictResponse({
    description: 'Correo duplicado o último administrador activo.',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserDto,
  ) {
    return this.commands.execute(new UpdateUserCommand(id, body));
  }

  @Patch(':id/activity')
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({
    summary: 'Activar o desactivar un usuario (solo administradores)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['isActive'],
      properties: { isActive: { type: 'boolean' } },
    },
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'isActive'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        isActive: { type: 'boolean' },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Identificador o estado inválido.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.' })
  @ApiConflictResponse({
    description:
      'No se puede desactivar la propia cuenta ni al último administrador activo.',
  })
  setActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') actorId: string,
    @Body({ schema: setUserActivitySchema }) body: SetUserActivityDto,
  ) {
    return this.commands.execute(
      new SetUserActivityCommand(id, actorId, body.isActive),
    );
  }

  @Patch(':id/password')
  @HttpCode(204)
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({
    summary: 'Cambiar la contraseña de un usuario (solo administradores)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['password'],
      properties: {
        password: {
          type: 'string',
          format: 'password',
          minLength: 8,
          maxLength: 128,
        },
      },
    },
  })
  @ApiNoContentResponse({ description: 'Contraseña actualizada.' })
  @ApiBadRequestResponse({
    description: 'Identificador o contraseña inválidos.',
  })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado.' })
  async setPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: setUserPasswordSchema }) body: SetUserPasswordDto,
  ): Promise<void> {
    await this.commands.execute(new SetUserPasswordCommand(id, body.password));
  }

  @Post()
  @Authenticate({ providers: [JwtAuthProvider] })
  @UseGuards(ListUsersAdminGuard)
  @ApiOperation({
    summary: 'Crear un usuario con sus datos personales (solo administradores)',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'email', 'password'],
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 120 },
        email: { type: 'string', format: 'email' },
        password: {
          type: 'string',
          format: 'password',
          minLength: 8,
          maxLength: 128,
        },
        lastName: { type: 'string', minLength: 1, maxLength: 120 },
        phone: { type: 'string', minLength: 1, maxLength: 30 },
        document: { type: 'string', minLength: 1, maxLength: 50 },
        birthDate: { type: 'string', format: 'date' },
        residence: { type: 'string', minLength: 1, maxLength: 200 },
        role: {
          type: 'string',
          enum: Object.values(UserRole),
          default: UserRole.CLIENTE,
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Datos de usuario inválidos.' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido.' })
  @ApiForbiddenResponse({ description: 'Se requiere el rol ADMIN.' })
  async create(@Body({ schema: createUserSchema }) body: CreateUserDto) {
    const user = await this.commands.execute(new CreateUserCommand(body));
    return PublicUser.toDto(user);
  }
}
