import { z } from 'zod';
import type {
  AdvanceOrderItemInputDto as AdvanceOrderItemContract,
  CancelOrderItemsInputDto as CancelOrderItemsContract,
  CreateOrderLineDto as CreateOrderLineContract,
  CreateOrderSelectionDto as CreateOrderSelectionContract,
  CreateTableOrderDto as CreateTableOrderContract,
  CreateCustomerPaymentDto as CreateCustomerPaymentContract,
  OrderItemsInputDto as OrderItemsContract,
} from '@restaurante/contracts';
import { OrderItemStatus } from '../enums/order-item-status.enum.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';

export const createCustomerPaymentSchema: z.ZodType<CreateCustomerPaymentContract> = z
  .object({ method: z.enum([PaymentMethod.CASH, PaymentMethod.YAPE]) })
  .strict();
export type CreateCustomerPaymentDto = CreateCustomerPaymentContract;

export const cancelOrderItemsSchema: z.ZodType<CancelOrderItemsContract> = z
  .object({
    reason: z.string().trim().min(1),
    itemIds: z
      .array(z.uuid())
      .min(1)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'No se pueden repetir unidades',
      })
      .optional(),
  })
  .strict();
export type CancelOrderItemsDto = CancelOrderItemsContract;

export const advanceOrderItemSchema: z.ZodType<AdvanceOrderItemContract> = z
  .object({
    status: z.enum([
      OrderItemStatus.IN_PREPARATION,
      OrderItemStatus.READY,
      OrderItemStatus.DELIVERED,
    ]),
  })
  .strict();
export type AdvanceOrderItemDto = AdvanceOrderItemContract;

const selectionSchema: z.ZodType<CreateOrderSelectionContract> = z
  .object({
    extraProductId: z.uuid().optional(),
    drinkProductId: z.uuid().optional(),
  })
  .strict();

export const lineSchema: z.ZodType<CreateOrderLineContract> = z
  .object({
    productId: z.uuid(),
    quantity: z.number().int().positive().safe(),
    selections: z.array(selectionSchema).optional(),
  })
  .strict()
  .refine(
    (line) => !line.selections || line.selections.length <= line.quantity,
    {
      message: 'No puede haber más selecciones que unidades',
      path: ['selections'],
    },
  );

export const orderItemsSchema: z.ZodType<OrderItemsContract> = z
  .object({ items: z.array(lineSchema).min(1) })
  .strict();
export type OrderItemsDto = OrderItemsContract;

export const createTableOrderSchema: z.ZodType<CreateTableOrderContract> = z
  .object({
    snapshotId: z.uuid(),
    customerId: z.uuid().optional(),
    customerName: z.string().trim().max(120).optional(),
    items: z.array(lineSchema).min(1),
  })
  .strict()
  .refine((value) => !(value.customerId && value.customerName !== undefined), {
    message: 'Indica un cliente existente o un nombre para uno nuevo, no ambos',
  });
export type CreateTableOrderDto = CreateTableOrderContract;
