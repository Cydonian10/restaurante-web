import { ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { User } from '../../auth/entities/user.entity.js';
import { UserRole } from '../enums/user-role.enum.js';

// Serializa todos los cambios que pueden reducir los administradores activos.
export async function lockAdminInvariant(
  manager: EntityManager,
): Promise<void> {
  await manager.query(
    "SELECT pg_advisory_xact_lock(hashtext('users:active-admin-invariant'))",
  );
}

export async function ensureAnotherActiveAdmin(
  manager: EntityManager,
  user: User,
): Promise<void> {
  if (user.role !== UserRole.ADMIN || !user.isActive) return;
  const activeAdmins = await manager.count(User, {
    where: { role: UserRole.ADMIN, isActive: true },
  });
  if (activeAdmins <= 1) {
    throw new ConflictException(
      'Debe existir al menos un administrador activo',
    );
  }
}
