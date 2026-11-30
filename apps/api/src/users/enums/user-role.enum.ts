import type { UserRole as UserRoleContract } from '@restaurante/contracts';

export const UserRole = {
  ADMIN: 'ADMIN',
  COCINA: 'COCINA',
  ATENCION: 'ATENCION',
  MOZO: 'MOZO',
  CLIENTE: 'CLIENTE',
} as const satisfies Record<UserRoleContract, UserRoleContract>;

export type UserRole = UserRoleContract;
