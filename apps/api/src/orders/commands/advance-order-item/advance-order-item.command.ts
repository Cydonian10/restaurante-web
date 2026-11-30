import type { UserRole } from '../../../users/enums/user-role.enum.js';
import type { OrderItemStatus } from '../../enums/order-item-status.enum.js';

export class AdvanceOrderItemCommand {
  constructor(
    public readonly itemId: string,
    public readonly status: OrderItemStatus,
    public readonly role: UserRole,
  ) {}
}
