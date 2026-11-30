import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { User } from '../../../auth/entities/user.entity.js';
import { SetUserPasswordCommand } from './set-user-password.command.js';

@CommandHandler(SetUserPasswordCommand)
export class SetUserPasswordHandler implements ICommandHandler<SetUserPasswordCommand> {
  constructor(
    private readonly db: DataSource,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute({ id, password }: SetUserPasswordCommand): Promise<void> {
    const passwordHash = await this.hasher.hash(password);
    const result = await this.db
      .createQueryBuilder()
      .update(User)
      .set({ passwordHash, sessionVersion: () => 'session_version + 1' })
      .where('id = :id', { id })
      .execute();
    if (!result.affected) throw new NotFoundException('Usuario no encontrado');
    // Currently refresh tokens are disabled; this also revokes them if enabled.
    await this.tokens.revokeAll(id);
  }
}
