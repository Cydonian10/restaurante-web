import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { UserRole } from '../../users/enums/user-role.enum.js';

@Injectable()
export class OrdersReadGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: { role: UserRole } }>();
    return (
      !!request.user &&
      ([UserRole.ADMIN, UserRole.MOZO, UserRole.COCINA] as UserRole[]).includes(
        request.user.role,
      )
    );
  }
}
