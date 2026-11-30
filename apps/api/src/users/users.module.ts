import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity.js';
import { Person } from './entities/person.entity.js';
import { UsersController } from './controllers/users.controller.js';
import { CreateUserHandler } from './commands/create-user/create-user.handler.js';
import { ListUsersHandler } from './queries/list-users/list-users.handler.js';
import { GetAdminUserHandler } from './queries/get-admin-user/get-admin-user.handler.js';
import { UpdateUserHandler } from './commands/update-user/update-user.handler.js';
import { SetUserActivityHandler } from './commands/set-user-activity/set-user-activity.handler.js';
import { SetUserPasswordHandler } from './commands/set-user-password/set-user-password.handler.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Person])],
  controllers: [UsersController],
  providers: [
    CreateUserHandler,
    ListUsersHandler,
    GetAdminUserHandler,
    UpdateUserHandler,
    SetUserActivityHandler,
    SetUserPasswordHandler,
  ],
})
export class UsersModule {}
