import { Command } from '@nestjs/cqrs';
import type { AdminUserDetailDto } from '../../dtos/admin-user-detail.dto.js';
import type { UpdateUserDto } from '../../dtos/update-user.dto.js';

export class UpdateUserCommand extends Command<AdminUserDetailDto> {
  constructor(
    public readonly id: string,
    public readonly data: UpdateUserDto,
  ) {
    super();
  }
}
