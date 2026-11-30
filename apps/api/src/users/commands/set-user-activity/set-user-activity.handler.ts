import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { User } from '../../../auth/entities/user.entity.js';
import {
  ensureAnotherActiveAdmin,
  lockAdminInvariant,
} from '../admin-invariant.js';
import { SetUserActivityCommand } from './set-user-activity.command.js';

@CommandHandler(SetUserActivityCommand)
export class SetUserActivityHandler implements ICommandHandler<SetUserActivityCommand> {
  constructor(private readonly db: DataSource) {}

  async execute({ id, actorId, isActive }: SetUserActivityCommand) {
    return this.db.transaction(async (manager) => {
      await lockAdminInvariant(manager);
      const user = await manager.findOneBy(User, { id });
      if (!user) throw new NotFoundException('Usuario no encontrado');
      if (!isActive && id === actorId) {
        throw new ConflictException('No puedes desactivar tu propia cuenta');
      }
      if (!isActive && user.isActive) {
        await ensureAnotherActiveAdmin(manager, user);
      }
      user.isActive = isActive;
      await manager.save(user);
      return { id: user.id, isActive: user.isActive };
    });
  }
}
