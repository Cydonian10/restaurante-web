export type UserRole = "ADMIN" | "COCINA" | "ATENCION" | "MOZO" | "CLIENTE";

export interface ListUsersDto {
  page: number;
  limit: number;
  search?: string;
  role?: UserRole;
  emailVerified?: boolean;
}

export interface ListedUserDto {
  id: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  isActive: boolean;
  person: {
    name: string;
    lastName: string | null;
    phone: string | null;
  } | null;
}

export interface AdminUserDetailDto extends Omit<ListedUserDto, "person"> {
  person: {
    name: string;
    lastName: string | null;
    phone: string | null;
    document: string | null;
    birthDate: string | null;
    residence: string | null;
  } | null;
}

export interface CreateUserDto {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
  lastName?: string;
  phone?: string;
  document?: string;
  birthDate?: string;
  residence?: string;
}

export interface UpdateUserDto {
  name: string;
  email: string;
  role: UserRole;
  lastName?: string | null;
  phone?: string | null;
  document?: string | null;
  birthDate?: string | null;
  residence?: string | null;
}
