import { NotFoundException } from '@nestjs/common';
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../../auth/entities/user.entity.js';
import { GetAdminUserQuery } from './get-admin-user.query.js';

@QueryHandler(GetAdminUserQuery)
export class GetAdminUserHandler implements IQueryHandler<GetAdminUserQuery> {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async execute({ id }: GetAdminUserQuery) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    const { person } = user;
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      isActive: user.isActive,
      person: person
        ? {
            name: person.name,
            lastName: person.lastName,
            phone: person.phone,
            document: person.document,
            birthDate: person.birthDate,
            residence: person.residence,
          }
        : null,
    };
  }
}
