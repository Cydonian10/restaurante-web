import { PasswordHasher } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { User } from '../auth/entities/user.entity.js';
import { Person } from '../users/entities/person.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { bootstrapAdmin } from './bootstrap-admin.js';

const credentials = {
  ADMIN_NAME: 'Administradora',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'safe-password123',
};

function setup() {
  const manager = {
    query: vi.fn().mockResolvedValue([]),
    findOne: vi.fn().mockResolvedValue(null),
    getRepository: vi.fn(),
    create: vi.fn((_entity: unknown, value: object) => value),
    save: vi.fn().mockImplementation(async (value: unknown) => value),
  };
  manager.getRepository.mockReturnValue({ findOne: manager.findOne });
  const dataSource = {
    transaction: vi.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  return { manager, dataSource };
}

describe('bootstrapAdmin', () => {
  it('creates an ADMIN and person together with a usable password hash', async () => {
    const { manager, dataSource } = setup();

    await expect(
      bootstrapAdmin(dataSource as never, credentials),
    ).resolves.toBe('created');

    expect(dataSource.transaction).toHaveBeenCalledOnce();
    const user = manager.create.mock.calls.find(
      ([entity]) => entity === User,
    )?.[1] as User;
    const person = manager.create.mock.calls.find(
      ([entity]) => entity === Person,
    )?.[1] as Person;
    expect(user).toMatchObject({
      email: credentials.ADMIN_EMAIL,
      role: UserRole.ADMIN,
    });
    expect(user.id).toEqual(expect.any(String));
    expect(user.passwordHash).not.toBe(credentials.ADMIN_PASSWORD);
    expect(
      await new PasswordHasher().verify(
        credentials.ADMIN_PASSWORD,
        user.passwordHash,
      ),
    ).toBe(true);
    expect(person).toMatchObject({
      userId: user.id,
      name: credentials.ADMIN_NAME,
    });
    expect(manager.save).toHaveBeenCalledWith(user);
    expect(manager.save).toHaveBeenCalledWith(person);
  });

  it('preserves an existing active ADMIN without requiring initial credentials', async () => {
    const { manager, dataSource } = setup();
    manager.findOne.mockResolvedValueOnce({
      id: 'existing',
      role: UserRole.ADMIN,
      isActive: true,
    });

    await expect(bootstrapAdmin(dataSource as never, {})).resolves.toBe(
      'exists',
    );

    expect(manager.getRepository).toHaveBeenCalledWith(User);
    expect(manager.findOne).toHaveBeenCalledWith({
      where: { role: UserRole.ADMIN, isActive: true },
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.create).not.toHaveBeenCalled();
  });

  it('does not recreate the administrator or reset its password on a subsequent startup', async () => {
    const { manager, dataSource } = setup();
    await bootstrapAdmin(dataSource as never, credentials);
    const user = manager.create.mock.calls.find(
      ([entity]) => entity === User,
    )?.[1] as User;
    const originalHash = user.passwordHash;
    manager.findOne.mockResolvedValueOnce(user);
    manager.save.mockClear();

    await expect(
      bootstrapAdmin(dataSource as never, {
        ...credentials,
        ADMIN_PASSWORD: 'different-password123',
      }),
    ).resolves.toBe('exists');

    expect(user.passwordHash).toBe(originalHash);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { ...credentials, ADMIN_NAME: '' },
    { ...credentials, ADMIN_EMAIL: undefined },
    { ...credentials, ADMIN_EMAIL: 'invalid-email' },
    { ...credentials, ADMIN_PASSWORD: 'short' },
    { ...credentials, ADMIN_PASSWORD: 'x'.repeat(129) },
  ])(
    'rejects missing or invalid credentials before writing accounts (%j)',
    async (env) => {
      const { manager, dataSource } = setup();

      await expect(bootstrapAdmin(dataSource as never, env)).rejects.toThrow();

      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.create).not.toHaveBeenCalled();
    },
  );

  it('does not promote or overwrite an account that already owns the configured email', async () => {
    const { manager, dataSource } = setup();
    const existing = {
      id: 'existing-client',
      role: UserRole.CLIENTE,
      passwordHash: 'original',
    };
    manager.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);

    await expect(
      bootstrapAdmin(dataSource as never, credentials),
    ).rejects.toThrow();

    expect(existing).toEqual({
      id: 'existing-client',
      role: UserRole.CLIENTE,
      passwordHash: 'original',
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.create).not.toHaveBeenCalled();
  });

  it('propagates persistence failures so initialization cannot report success', async () => {
    const { manager, dataSource } = setup();
    const failure = new Error('person persistence failed');
    manager.save
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(failure);

    await expect(bootstrapAdmin(dataSource as never, credentials)).rejects.toBe(
      failure,
    );
  });
});
