import { PasswordHasher } from '@nestjs/authentication';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { User } from '../auth/entities/user.entity.js';
import { registerSchema } from '../auth/dtos/register.dto.js';
import { Person } from '../users/entities/person.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';

/** Crea el primer administrador sin modificar cuentas existentes. */
export async function bootstrapAdmin(
  db: DataSource,
  env: NodeJS.ProcessEnv = process.env,
): Promise<'created' | 'exists'> {
  return db.transaction(async (manager) => {
    // Evita crear más de un administrador si varias instancias arrancan juntas.
    await manager.query('SELECT pg_advisory_xact_lock($1, $2)', [2026, 1602]);

    const users = manager.getRepository(User);
    if (await users.findOne({ where: { role: UserRole.ADMIN, isActive: true } }))
      return 'exists';

    const input = registerSchema.safeParse({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    });
    if (!input.success) {
      throw new Error(
        'Configura ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD válidos para crear el primer administrador',
      );
    }

    if (await users.findOne({ where: { email: input.data.email } })) {
      throw new Error('El correo del administrador inicial ya está registrado');
    }

    const user = manager.create(User, {
      id: randomUUID(),
      email: input.data.email,
      passwordHash: await new PasswordHasher().hash(input.data.password),
      role: UserRole.ADMIN,
    });
    await manager.save(user);
    await manager.save(
      manager.create(Person, {
        id: randomUUID(),
        userId: user.id,
        name: input.data.name,
      }),
    );
    return 'created';
  });
}
