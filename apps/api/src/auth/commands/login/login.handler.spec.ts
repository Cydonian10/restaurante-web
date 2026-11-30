import { describe, expect, it, vi } from 'vitest';
import { LoginHandler } from './login.handler.js';
import { UserRole } from '../../../users/enums/user-role.enum.js';

describe('LoginHandler activity and sessions', () => {
  function setup(isActive: boolean) {
    const user = {
      id: 'user-id',
      isActive,
      sessionVersion: 3,
      passwordHash: 'hashed',
      role: UserRole.CLIENTE,
      person: { name: 'Ana' },
    };
    const qb: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const method of ['leftJoinAndSelect', 'addSelect', 'where'])
      qb[method] = vi.fn(() => qb);
    qb.getOne = vi.fn().mockResolvedValue(user);
    const tokens = {
      issue: vi.fn().mockResolvedValue({ accessToken: 'token' }),
    };
    const hasher = {
      verify: vi.fn().mockResolvedValue(true),
      needsRehash: vi.fn().mockReturnValue(false),
    };
    const handler = new LoginHandler(
      hasher as never,
      tokens as never,
      { createQueryBuilder: () => qb } as never,
    );
    return { handler, tokens };
  }
  it('rejects inactive accounts even with a correct password', async () => {
    const { handler, tokens } = setup(false);
    await expect(
      handler.execute({
        data: { email: 'ana@example.com', password: 'password' },
      } as never),
    ).rejects.toThrow();
    expect(tokens.issue).not.toHaveBeenCalled();
  });
  it('issues an active account token with its session version', async () => {
    const { handler, tokens } = setup(true);
    await expect(
      handler.execute({
        data: { email: 'ana@example.com', password: 'password' },
      } as never),
    ).resolves.toMatchObject({ accessToken: 'token' });
    expect(tokens.issue).toHaveBeenCalledWith(
      'user-id',
      expect.objectContaining({ claims: expect.objectContaining({ sv: 3 }) }),
    );
  });
});
