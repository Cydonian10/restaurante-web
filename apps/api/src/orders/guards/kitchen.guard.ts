import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { UserRole } from '../../users/enums/user-role.enum.js';

@Injectable()
export class KitchenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: { role: UserRole } }>();
    return !!user && ([UserRole.ADMIN, UserRole.COCINA] as UserRole[]).includes(user.role);
  }
}
