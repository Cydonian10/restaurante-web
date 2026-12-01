import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { DataSource, In } from 'typeorm';
import { UserRole } from '../../../users/enums/user-role.enum.js';
import { Order } from '../../entities/order.entity.js';
import { OrderItem } from '../../entities/order-item.entity.js';
import { Payment } from '../../entities/payment.entity.js';
import { TableSessionCustomer } from '../../entities/table-session-customer.entity.js';
import { OrderItemStatus } from '../../enums/order-item-status.enum.js';
import { PaymentMethod } from '../../enums/payment-method.enum.js';
import { closeSessionIfResolved, lockOpenSession } from '../order-items.js';
import { PayCustomerAccountCommand } from './pay-customer-account.command.js';

const formatCents = (cents: bigint) =>
  `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;

@CommandHandler(PayCustomerAccountCommand)
export class PayCustomerAccountHandler implements ICommandHandler<PayCustomerAccountCommand> {
  constructor(private readonly db: DataSource) {}

  async execute({
    sessionId,
    customerId,
    input,
    role,
  }: PayCustomerAccountCommand) {
    if (!([UserRole.ADMIN, UserRole.MOZO] as UserRole[]).includes(role))
      throw new ForbiddenException('Rol no autorizado para registrar pagos');

    return this.db.transaction(async (manager) => {
      await lockOpenSession(manager, sessionId);
      const customer = await manager
        .getRepository(TableSessionCustomer)
        .findOneBy({ id: customerId, tableSessionId: sessionId });
      if (!customer)
        throw new NotFoundException('Cliente no encontrado en la atención');

      const existingPayment = await manager.getRepository(Payment).findOneBy({
        tableSessionCustomerId: customerId,
      });
      if (existingPayment)
        throw new ConflictException('La cuenta del cliente ya está pagada');

      const orders = await manager.getRepository(Order).findBy({
        tableSessionId: sessionId,
        customerId,
      });
      const items = orders.length
        ? await manager.getRepository(OrderItem).findBy({
            orderId: In(orders.map(({ id }) => id)),
          })
        : [];
      const resolved =
        items.length > 0 &&
        items.every(
          (item) =>
            item.status === OrderItemStatus.DELIVERED ||
            item.status === OrderItemStatus.CANCELLED,
        );
      if (!resolved)
        throw new ConflictException(
          'Todos los productos de la cuenta deben estar entregados o anulados',
        );

      const cents = items
        .filter((item) => item.status === OrderItemStatus.DELIVERED)
        .reduce((sum, item) => {
          const [whole, fraction = ''] = item.unitPrice.split('.');
          return sum + BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
        }, 0n);
      const amount = formatCents(cents);
      if (cents === 0n) {
        await closeSessionIfResolved(manager, sessionId);
        return {
          customerId,
          paymentId: null,
          amount,
          method: null,
          paidAt: null,
          resolvedWithoutPayment: true,
        };
      }

      const paidAt = new Date();
      const payment = await manager.save(Payment, {
        tableSessionCustomerId: customerId,
        amount,
        method: input.method as PaymentMethod,
        paidAt,
      });
      await closeSessionIfResolved(manager, sessionId);
      return {
        customerId,
        paymentId: payment.id,
        amount: payment.amount,
        method: payment.method,
        paidAt: payment.paidAt,
        resolvedWithoutPayment: false,
      };
    });
  }
}
