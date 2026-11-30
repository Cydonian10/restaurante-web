import { describe, expect, it } from 'vitest';
import { UserRole } from '../enums/user-role.enum.js';
import { updateUserSchema } from './update-user.dto.js';

const data = { name: 'Ana', email: 'ana@example.com', role: UserRole.CLIENTE };

describe('updateUserSchema', () => {
  it('accepts all editable personal fields and explicit nulls', () => {
    expect(
      updateUserSchema.parse({
        ...data,
        lastName: 'Pérez',
        phone: null,
        document: null,
        birthDate: '2000-01-01',
        residence: null,
      }),
    ).toMatchObject({ ...data, phone: null, birthDate: '2000-01-01' });
  });

  it.each([
    { name: '' },
    { email: 'invalid' },
    { role: 'INVALID' },
    { phone: 'x'.repeat(31) },
    { document: 'x'.repeat(51) },
    { birthDate: '2000-02-30' },
    { residence: 'x'.repeat(201) },
  ])('rejects invalid editable data %j', (invalid) => {
    expect(updateUserSchema.safeParse({ ...data, ...invalid }).success).toBe(
      false,
    );
  });
});
