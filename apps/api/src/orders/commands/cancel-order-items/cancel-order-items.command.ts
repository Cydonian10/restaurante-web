import type { UserRole } from '../../../users/enums/user-role.enum.js';

export class CancelOrderItemsCommand {
  constructor(
    public readonly orderId: string,
    public readonly reason: string,
    public readonly itemIds: string[] | undefined,
    public readonly userId: string,
    public readonly role: UserRole,
  ) {}
}
