import type { CreateCustomerPaymentDto } from '../../dtos/order.dto.js';
import type { UserRole } from '../../../users/enums/user-role.enum.js';

export class PayCustomerAccountCommand {
  constructor(
    public readonly sessionId: string,
    public readonly customerId: string,
    public readonly input: CreateCustomerPaymentDto,
    public readonly role: UserRole,
  ) {}
}
