import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { User } from '../../../auth/entities/user.entity.js';
import { UserRole } from '../../enums/user-role.enum.js';
import { ListUsersHandler } from './list-users.handler.js';
import { ListUsersQuery } from './list-users.query.js';

describe('ListUsersHandler activity', () => {
  it('includes active and inactive users while preserving nullable personal data', async () => {
    const row = {
      id: 'active',
      email: 'ana@example.com',
      role: UserRole.CLIENTE,
      emailVerified: false,
      isActive: true,
      name: null,
      lastName: null,
      phone: null,
    };
    const query = {
      leftJoin: vi.fn().mockReturnThis(),
      getCount: vi.fn().mockResolvedValue(2),
      select: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      addOrderBy: vi.fn().mockReturnThis(),
      offset: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      getRawMany: vi
        .fn()
        .mockResolvedValue([
          row,
          {
            ...row,
            id: 'inactive',
            isActive: false,
            name: 'Ana',
            lastName: 'Pérez',
            phone: '123',
          },
        ]),
    };
    const users = { createQueryBuilder: vi.fn().mockReturnValue(query) };
    const result = await new ListUsersHandler(
      users as unknown as Repository<User>,
    ).execute(new ListUsersQuery({ page: 1, limit: 10 }));
    expect(result.items).toEqual([
      {
        id: 'active',
        email: row.email,
        role: row.role,
        emailVerified: false,
        isActive: true,
        person: null,
      },
      {
        id: 'inactive',
        email: row.email,
        role: row.role,
        emailVerified: false,
        isActive: false,
        person: { name: 'Ana', lastName: 'Pérez', phone: '123' },
      },
    ]);
    expect(result.total).toBe(2);
  });
});
