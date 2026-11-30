import { Query } from '@nestjs/cqrs';
import type { AdminUserDetailDto } from '../../dtos/admin-user-detail.dto.js';

export class GetAdminUserQuery extends Query<AdminUserDetailDto> {
  constructor(public readonly id: string) {
    super();
  }
}
