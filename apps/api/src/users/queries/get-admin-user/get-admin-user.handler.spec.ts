import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { User } from '../../../auth/entities/user.entity.js';
import { UserRole } from '../../enums/user-role.enum.js';
import { GetAdminUserHandler } from './get-admin-user.handler.js';
import { GetAdminUserQuery } from './get-admin-user.query.js';

const detail = {
  id: 'user-id',
  email: 'ana@example.com',
  role: UserRole.CLIENTE,
  emailVerified: false,
  isActive: false,
  person: {
    name: 'Ana',
    lastName: 'Pérez',
    phone: null,
    document: '123',
    birthDate: '2000-01-02',
    residence: 'Lima',
  },
};

function setup(user: unknown) {
  const users = { findOneBy: vi.fn().mockResolvedValue(user) };
  return new GetAdminUserHandler(users as unknown as Repository<User>);
}

describe('GetAdminUserHandler', () => {
  it('returns all editable data for an inactive user without exposing credentials or internal person fields', async () => {
    const handler = setup({
      ...detail,
      passwordHash: 'secret',
      person: { ...detail.person, id: 'person-id', userId: detail.id },
    });
    expect(await handler.execute(new GetAdminUserQuery(detail.id))).toEqual(
      detail,
    );
  });

  it('handles users without an associated person', async () => {
    const handler = setup({ ...detail, isActive: true, person: null });
    expect(await handler.execute(new GetAdminUserQuery(detail.id))).toEqual({
      ...detail,
      isActive: true,
      person: null,
    });
  });

  it('rejects nonexistent users', async () => {
    await expect(
      setup(null).execute(new GetAdminUserQuery('missing')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
