import { ApiProperty } from '@nestjs/swagger';
import type { AdminUserDetailDto as AdminUserDetailContract } from '@restaurante/contracts';
import { ListedUserDto } from './list-users.dto.js';

export class AdminUserDetailDto
  extends ListedUserDto
  implements AdminUserDetailContract
{
  @ApiProperty({
    type: 'object',
    nullable: true,
    required: [
      'name',
      'lastName',
      'phone',
      'document',
      'birthDate',
      'residence',
    ],
    properties: {
      name: { type: 'string' },
      lastName: { type: 'string', nullable: true },
      phone: { type: 'string', nullable: true },
      document: { type: 'string', nullable: true },
      birthDate: { type: 'string', format: 'date', nullable: true },
      residence: { type: 'string', nullable: true },
    },
  })
  declare person: {
    name: string;
    lastName: string | null;
    phone: string | null;
    document: string | null;
    birthDate: string | null;
    residence: string | null;
  } | null;
}
