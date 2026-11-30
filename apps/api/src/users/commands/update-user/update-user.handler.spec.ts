import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Person } from '../../entities/person.entity.js';
import { UserRole } from '../../enums/user-role.enum.js';
import { UpdateUserCommand } from './update-user.command.js';
import { UpdateUserHandler } from './update-user.handler.js';

const data = { name: 'Ana', email: 'new@example.com', role: UserRole.MOZO };
function setup() {
  const user = {
    id: 'user-id',
    email: 'old@example.com',
    role: UserRole.CLIENTE,
    emailVerified: true,
    isActive: false,
    passwordHash: 'secret',
    person: {
      id: 'person-id',
      userId: 'user-id',
      name: 'Old',
      phone: '123',
      lastName: 'Old',
      document: '123',
      birthDate: '2000-01-01',
      residence: 'Lima',
    },
  };
  const manager = {
    query: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(2),
    findOneBy: vi.fn().mockResolvedValue(user),
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn().mockResolvedValue(undefined),
  };
  const db = {
    transaction: vi.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  return { user, manager, db, handler: new UpdateUserHandler(db as never) };
}

describe('UpdateUserHandler', () => {
  it('updates user and person in one transaction and resets verification for a new email', async () => {
    const { user, manager, db, handler } = setup();
    const result = await handler.execute(new UpdateUserCommand(user.id, data));
    expect(db.transaction).toHaveBeenCalledOnce();
    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        email: data.email,
        role: data.role,
        emailVerified: false,
      }),
    );
    expect(manager.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        id: 'person-id',
        name: data.name,
        lastName: null,
        phone: null,
        document: null,
        birthDate: null,
        residence: null,
      }),
    );
    expect(result.isActive).toBe(false);
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('password');
  });

  it('preserves verification when the email is unchanged', async () => {
    const { user, handler } = setup();
    const result = await handler.execute(
      new UpdateUserCommand(user.id, { ...data, email: user.email }),
    );
    expect(result.emailVerified).toBe(true);
  });

  it('creates a person when the user has none', async () => {
    const { user, manager, handler } = setup();
    manager.findOneBy.mockResolvedValue({ ...user, person: null });
    const input = {
      ...data,
      lastName: 'Pérez',
      phone: '999',
      document: '456',
      birthDate: '2000-01-01',
      residence: 'Lima',
    };
    const result = await handler.execute(new UpdateUserCommand(user.id, input));
    expect(manager.create).toHaveBeenCalledWith(
      Person,
      expect.objectContaining({ userId: user.id }),
    );
    expect(result.person).toEqual({
      name: input.name,
      lastName: input.lastName,
      phone: input.phone,
      document: input.document,
      birthDate: input.birthDate,
      residence: input.residence,
    });
  });

  it('rejects a missing user without writing', async () => {
    const { manager, handler } = setup();
    manager.findOneBy.mockResolvedValue(null);
    await expect(
      handler.execute(new UpdateUserCommand('missing', data)),
    ).rejects.toThrow(NotFoundException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('reports a duplicate email as a conflict', async () => {
    const { db, handler } = setup();
    db.transaction.mockRejectedValue({
      code: '23505',
      constraint: 'UQ_users_email',
    });
    await expect(
      handler.execute(new UpdateUserCommand('user-id', data)),
    ).rejects.toThrow(ConflictException);
  });

  it('propagates person save failures out of the transaction', async () => {
    const { manager, handler } = setup();
    const failure = new Error('person save failed');
    manager.save
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(failure);
    await expect(
      handler.execute(new UpdateUserCommand('user-id', data)),
    ).rejects.toBe(failure);
  });
  it('rejects demoting the last active administrator without writing', async () => {
    const { user, manager, handler } = setup();
    user.role = UserRole.ADMIN;
    user.isActive = true;
    manager.count.mockResolvedValue(1);
    await expect(
      handler.execute(new UpdateUserCommand(user.id, data)),
    ).rejects.toThrow(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('allows demoting an administrator when another active administrator remains', async () => {
    const { user, manager, handler } = setup();
    user.role = UserRole.ADMIN;
    user.isActive = true;
    manager.count.mockResolvedValue(2);
    const result = await handler.execute(new UpdateUserCommand(user.id, data));
    expect(result.role).toBe(UserRole.MOZO);
  });
});
