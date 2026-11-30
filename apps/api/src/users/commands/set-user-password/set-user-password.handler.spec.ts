import { describe, expect, it, vi } from 'vitest';
import { SetUserPasswordHandler } from './set-user-password.handler.js';

describe('SetUserPasswordHandler', () => {
  function setup(affected = 1) {
    const qb = {
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue({ affected }),
    };
    const hasher = { hash: vi.fn().mockResolvedValue('hashed-password') };
    const tokens = { revokeAll: vi.fn().mockResolvedValue(undefined) };
    const handler = new SetUserPasswordHandler(
      { createQueryBuilder: () => qb } as never,
      hasher as never,
      tokens as never,
    );
    return { handler, qb, hasher, tokens };
  }
  it('stores a hash and advances the session version in the same update', async () => {
    const { handler, qb, hasher, tokens } = setup();
    await expect(
      handler.execute({ id: 'user-id', password: 'new-password' }),
    ).resolves.toBeUndefined();
    expect(hasher.hash).toHaveBeenCalledWith('new-password');
    expect(qb.set).toHaveBeenCalledWith({
      passwordHash: 'hashed-password',
      sessionVersion: expect.any(Function),
    });
    expect(qb.set.mock.calls[0][0].sessionVersion()).toBe(
      'session_version + 1',
    );
    expect(tokens.revokeAll).toHaveBeenCalledWith('user-id');
  });
  it('returns not found without revoking sessions for a missing account', async () => {
    const { handler, tokens } = setup(0);
    await expect(
      handler.execute({ id: 'missing', password: 'new-password' }),
    ).rejects.toMatchObject({ status: 404 });
    expect(tokens.revokeAll).not.toHaveBeenCalled();
  });
});
