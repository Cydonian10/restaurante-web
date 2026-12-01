import type { ProductType } from "./products.js";

export interface CreateOrderSelectionDto {
  extraProductId?: string;
  drinkProductId?: string;
}

export interface CreateOrderLineDto {
  productId: string;
  quantity: number;
  selections?: CreateOrderSelectionDto[];
}

export interface CreateTableOrderDto {
  snapshotId: string;
  customerId?: string;
  customerName?: string;
  items: CreateOrderLineDto[];
}

export type OrderItemStatus =
  "PENDING" | "IN_PREPARATION" | "READY" | "DELIVERED" | "CANCELLED";

export type AdvanceOrderItemStatus = Extract<
  OrderItemStatus,
  "IN_PREPARATION" | "READY" | "DELIVERED"
>;

export interface OrderItemsInputDto {
  items: CreateOrderLineDto[];
}

export interface AdvanceOrderItemInputDto {
  status: AdvanceOrderItemStatus;
}

export interface CancelOrderItemsInputDto {
  reason: string;
  itemIds?: string[];
}

export interface NotCancelledOrderItemDto {
  id: string;
  status: OrderItemStatus;
}

export interface CancelOrderItemsResponseDto {
  cancelledItemIds: string[];
  notCancelled: NotCancelledOrderItemDto[];
}

export interface MenuSelectionResponseDto {
  id: string;
  orderItemId: string;
  extraProductId: string | null;
  drinkProductId: string | null;
}

export interface OrderItemResponseDto {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  unitPrice: string;
  status: OrderItemStatus;
  deliveredAt: Date | string | null;
  cancellationReason: string | null;
  cancelledAt: Date | string | null;
  cancelledByUserId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  menuSelection?: MenuSelectionResponseDto | null;
}

export interface KitchenItemResponseDto extends OrderItemResponseDto {
  productType: ProductType;
  tableNumber: number;
  zoneName: string;
  customerDisplayName: string;
}

export interface OrderResponseDto {
  id: string;
  tableSessionId: string;
  customerId: string;
  createdAt: Date | string;
  items: OrderItemResponseDto[];
}

export interface TableSessionCustomerResponseDto {
  id: string;
  sequence: number;
  name: string | null;
  displayName: string;
  total: string;
  payableAmount: string;
  paymentStatus: "PENDING" | "READY" | "ZERO" | "PAID";
  payment: CustomerPaymentRecordDto | null;
  orders: OrderResponseDto[];
}

export type PaymentMethod = "CASH" | "YAPE";

export interface CustomerPaymentRecordDto {
  id: string;
  amount: string;
  method: PaymentMethod;
  paidAt: Date | string;
}

export interface PaymentHistoryItemDto extends CustomerPaymentRecordDto {
  tableNumber: number;
  customerName: string;
}

export interface CreateCustomerPaymentDto {
  method: PaymentMethod;
}

export interface CustomerPaymentResponseDto {
  customerId: string;
  paymentId: string | null;
  amount: string;
  method: PaymentMethod | null;
  paidAt: Date | string | null;
  resolvedWithoutPayment: boolean;
}

export interface OpenTableSessionResponseDto {
  id: string;
  openedAt: Date | string;
  customers: TableSessionCustomerResponseDto[];
}

export interface TableSessionDetailResponseDto {
  tableId: string;
  session: OpenTableSessionResponseDto | null;
}

export interface CatalogSnapshotProductDto {
  id: string;
  nombre: string;
  precio: string;
  tipo: ProductType;
  descripcion: string | null;
  imageUrl: string | null;
}

export interface CatalogSnapshotResponseDto {
  id: string;
  products: CatalogSnapshotProductDto[];
  createdAt: Date | string;
}

export interface CreatedCustomerDto {
  id: string;
  tableSessionId: string;
  sequence: number;
  name: string | null;
}

export interface CreateTableOrderResponseDto {
  sessionId: string;
  customer: CreatedCustomerDto;
  order: OrderResponseDto;
}
