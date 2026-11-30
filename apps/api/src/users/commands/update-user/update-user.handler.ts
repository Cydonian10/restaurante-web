import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { User } from '../../../auth/entities/user.entity.js';
import { Person } from '../../entities/person.entity.js';
import { UserRole } from '../../enums/user-role.enum.js';
import {
  ensureAnotherActiveAdmin,
  lockAdminInvariant,
} from '../admin-invariant.js';
import { UpdateUserCommand } from './update-user.command.js';

@CommandHandler(UpdateUserCommand)
export class UpdateUserHandler implements ICommandHandler<UpdateUserCommand> {
  constructor(private readonly db: DataSource) {}

  async execute({ id, data }: UpdateUserCommand) {
    try {
      return await this.db.transaction(async (manager) => {
        await lockAdminInvariant(manager);
        const user = await manager.findOneBy(User, { id });
        if (!user) throw new NotFoundException('Usuario no encontrado');

        if (data.role !== UserRole.ADMIN) {
          await ensureAnotherActiveAdmin(manager, user);
        }

        if (user.email !== data.email) user.emailVerified = false;
        user.email = data.email;
        user.role = data.role;
        await manager.save(user);

        const person =
          user.person ??
          manager.create(Person, { id: randomUUID(), userId: id });
        person.name = data.name;
        person.lastName = data.lastName ?? null;
        person.phone = data.phone ?? null;
        person.document = data.document ?? null;
        person.birthDate = data.birthDate ?? null;
        person.residence = data.residence ?? null;
        await manager.save(person);

        return {
          id: user.id,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          isActive: user.isActive,
          person: {
            name: person.name,
            lastName: person.lastName,
            phone: person.phone,
            document: person.document,
            birthDate: person.birthDate,
            residence: person.residence,
          },
        };
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505' &&
        'constraint' in error &&
        error.constraint === 'UQ_users_email'
      ) {
        throw new ConflictException('El correo ya está registrado');
      }
      throw error;
    }
  }
}
