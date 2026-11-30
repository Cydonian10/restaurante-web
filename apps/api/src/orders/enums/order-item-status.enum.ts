import type { OrderItemStatus as OrderItemStatusContract } from '@restaurante/contracts';

export const OrderItemStatus = {
  PENDING: 'PENDING',
  IN_PREPARATION: 'IN_PREPARATION',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<OrderItemStatusContract, OrderItemStatusContract>;

export type OrderItemStatus = OrderItemStatusContract;
