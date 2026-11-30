import type {
  AdminUserDetailDto,
  CreateUserDto,
  ListedUserDto,
  ListUsersDto,
  Page,
  UpdateUserDto,
  UserRole,
} from '@restaurante/contracts';

export type RolUsuario = UserRole;

export type Usuario = ListedUserDto;
export type DetalleUsuario = AdminUserDetailDto;

export type DatosEdicionUsuario = UpdateUserDto;

export type PaginaUsuarios = Page<Usuario>;

export type FiltrosUsuarios = ListUsersDto;

export interface DatosUsuario extends CreateUserDto {
  role: RolUsuario;
}

export interface UsuarioCreado extends Omit<Usuario, 'person' | 'isActive'> {
  name: string;
  createdAt: string;
  person: {
    id: string;
    name: string;
    lastName: string | null;
    phone: string | null;
    document: string | null;
    birthDate: string | null;
    residence: string | null;
  };
}
