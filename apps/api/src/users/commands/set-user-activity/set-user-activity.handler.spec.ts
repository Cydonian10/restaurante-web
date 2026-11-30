import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { UserRole } from '../../enums/user-role.enum.js';
import { SetUserActivityCommand } from './set-user-activity.command.js';
import { UpdateUserHandler } from '../update-user/update-user.handler.js';
import { UpdateUserCommand } from '../update-user/update-user.command.js';
import { SetUserActivityHandler } from './set-user-activity.handler.js';

function setup() {
  const user = { id: 'target', role: UserRole.CLIENTE, isActive: true };
  const manager = {
    query: vi.fn().mockResolvedValue([]),
    findOneBy: vi.fn().mockResolvedValue(user),
    count: vi.fn().mockResolvedValue(2),
    save: vi.fn().mockImplementation(async (value) => value),
  };
  const db = {
    transaction: vi.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  return { user, manager, handler: new SetUserActivityHandler(db as never) };
}

describe('SetUserActivityHandler', () => {
  it.each([true, false])('persists activity %s', async (isActive) => {
    const { user, manager, handler } = setup();
    await handler.execute(
      new SetUserActivityCommand(user.id, 'actor', isActive),
    );
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ isActive }),
    );
  });

  it('rejects self-deactivation without writing', async () => {
    const { user, manager, handler } = setup();
    await expect(
      handler.execute(new SetUserActivityCommand(user.id, user.id, false)),
    ).rejects.toThrow(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects deactivating the last active administrator', async () => {
    const { user, manager, handler } = setup();
    user.role = UserRole.ADMIN;
    manager.count.mockResolvedValue(1);
    await expect(
      handler.execute(new SetUserActivityCommand(user.id, 'actor', false)),
    ).rejects.toThrow(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('allows deactivation when another active administrator remains', async () => {
    const { user, manager, handler } = setup();
    user.role = UserRole.ADMIN;
    await handler.execute(new SetUserActivityCommand(user.id, 'actor', false));
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: false }),
    );
  });

  it('allows reactivating an administrator when none are active', async () => {
    const { user, manager, handler } = setup();
    user.role = UserRole.ADMIN;
    user.isActive = false;
    manager.count.mockResolvedValue(0);
    await handler.execute(new SetUserActivityCommand(user.id, 'actor', true));
    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ isActive: true }),
    );
  });

  it('reports a nonexistent target without writing', async () => {
    const { manager, handler } = setup();
    manager.findOneBy.mockResolvedValue(null);
    await expect(
      handler.execute(new SetUserActivityCommand('missing', 'actor', false)),
    ).rejects.toThrow(NotFoundException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('preserves one administrator for overlapping deactivation and role change with a simulated transaction lock', async () => {
    const admins = [
      {
        id: 'first',
        role: UserRole.ADMIN,
        isActive: true,
        email: 'a@example.com',
        person: {},
      },
      {
        id: 'second',
        role: UserRole.ADMIN,
        isActive: true,
        email: 'b@example.com',
        person: {},
      },
    ];
    let tail = Promise.resolve();
    const db = {
      transaction: async (work: (m: unknown) => Promise<unknown>) => {
        let unlock!: () => void;
        const previous = tail;
        tail = new Promise<void>((resolve) => {
          unlock = resolve;
        });
        const manager = {
          query: async () => previous,
          findOneBy: async (_entity: unknown, { id }: { id: string }) =>
            admins.find((u) => u.id === id),
          count: async () =>
            admins.filter((u) => u.role === UserRole.ADMIN && u.isActive)
              .length,
          save: async (value: unknown) => value,
        };
        try {
          return await work(manager);
        } finally {
          unlock();
        }
      },
    };
    const results = await Promise.allSettled([
      new SetUserActivityHandler(db as never).execute(
        new SetUserActivityCommand('first', 'actor', false),
      ),
      new UpdateUserHandler(db as never).execute(
        new UpdateUserCommand('second', {
          name: 'B',
          email: 'b@example.com',
          role: UserRole.MOZO,
        }),
      ),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected && rejected.reason).toBeInstanceOf(ConflictException);
    expect(
      admins.filter((u) => u.role === UserRole.ADMIN && u.isActive),
    ).toHaveLength(1);
  });
});
