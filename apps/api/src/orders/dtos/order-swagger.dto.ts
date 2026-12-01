import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CreateCustomerPaymentDto as CreateCustomerPaymentContract,
  CustomerPaymentRecordDto as CustomerPaymentRecordContract,
  CustomerPaymentResponseDto as CustomerPaymentResponseContract,
  AdvanceOrderItemInputDto as AdvanceOrderItemContract,
  AdvanceOrderItemStatus as AdvanceOrderItemStatusContract,
  CancelOrderItemsInputDto as CancelOrderItemsInputContract,
  CancelOrderItemsResponseDto as CancelOrderItemsResponseContract,
  NotCancelledOrderItemDto as NotCancelledOrderItemContract,
  CatalogSnapshotProductDto as CatalogSnapshotProductContract,
  CatalogSnapshotResponseDto as CatalogSnapshotContract,
  CreateOrderLineDto as OrderLineContract,
  CreateOrderSelectionDto as MenuSelectionInputContract,
  CreateTableOrderDto as CreateTableOrderContract,
  CreateTableOrderResponseDto as CreateTableOrderResponseContract,
  CreatedCustomerDto as CreatedCustomerContract,
  KitchenItemResponseDto as KitchenItemResponseContract,
  MenuSelectionResponseDto as MenuSelectionResponseContract,
  OrderItemResponseDto as OrderItemResponseContract,
  OrderItemsInputDto as OrderItemsInputContract,
  OrderResponseDto as OrderResponseContract,
  OpenTableSessionResponseDto as OpenTableSessionContract,
  TableSessionCustomerResponseDto as TableSessionCustomerContract,
  TableSessionDetailResponseDto as TableSessionDetailContract,
  ProductType as ProductTypeContract,
} from '@restaurante/contracts';
import { OrderItemStatus } from '../enums/order-item-status.enum.js';
import { PaymentMethod } from '../enums/payment-method.enum.js';

export class CancelOrderItemsInputDto implements CancelOrderItemsInputContract {
  @ApiProperty({ description: 'Motivo obligatorio de la anulación.' })
  reason: string;
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    minItems: 1,
    description:
      'Unidades seleccionadas; omitir para anular el pedido completo.',
  })
  itemIds?: string[];
}

export class NotCancelledOrderItemDto implements NotCancelledOrderItemContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: OrderItemStatus }) status: OrderItemStatus;
}

export class CancelOrderItemsResponseDto implements CancelOrderItemsResponseContract {
  @ApiProperty({ type: [String], format: 'uuid' }) cancelledItemIds: string[];
  @ApiProperty({ type: [NotCancelledOrderItemDto] })
  notCancelled: NotCancelledOrderItemDto[];
}

export class MenuSelectionInputDto implements MenuSelectionInputContract {
  @ApiPropertyOptional({ format: 'uuid' }) extraProductId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) drinkProductId?: string;
}
export class OrderLineInputDto implements OrderLineContract {
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty({ minimum: 1, type: 'integer' }) quantity: number;
  @ApiPropertyOptional({
    type: [MenuSelectionInputDto],
    description: 'Selecciones por unidad de menú, en orden.',
  })
  selections?: MenuSelectionInputDto[];
}
export class OrderItemsInputDto implements OrderItemsInputContract {
  @ApiProperty({ type: [OrderLineInputDto], minItems: 1 })
  items: OrderLineInputDto[];
}
export class MenuSelectionResponseDto implements MenuSelectionResponseContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) orderItemId: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  extraProductId: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  drinkProductId: string | null;
}
export class OrderItemResponseDto implements OrderItemResponseContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) orderId: string;
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty() productName: string;
  @ApiProperty({ example: '12.50' }) unitPrice: string;
  @ApiProperty({ enum: OrderItemStatus }) status: OrderItemStatus;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deliveredAt: Date | null;
  @ApiProperty({ type: String, nullable: true })
  cancellationReason: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  cancelledByUserId: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
  @ApiPropertyOptional({ type: MenuSelectionResponseDto, nullable: true })
  menuSelection?: MenuSelectionResponseDto | null;
}
export class KitchenItemResponseDto
  extends OrderItemResponseDto
  implements KitchenItemResponseContract
{
  @ApiProperty({
    enum: ['BEBIDA', 'EXTRA', 'PLATO_FONDO', 'POSTRE', 'MENU', 'BEBIDA_MENU'],
  })
  productType: ProductTypeContract;
  @ApiProperty({ type: 'integer' }) tableNumber: number;
  @ApiProperty() zoneName: string;
  @ApiProperty() customerDisplayName: string;
}
export class AdvanceOrderItemInputDto implements AdvanceOrderItemContract {
  @ApiProperty({
    enum: [
      OrderItemStatus.IN_PREPARATION,
      OrderItemStatus.READY,
      OrderItemStatus.DELIVERED,
    ],
  })
  status: AdvanceOrderItemStatusContract;
}
export class OrderResponseDto implements OrderResponseContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) tableSessionId: string;
  @ApiProperty({ format: 'uuid' }) customerId: string;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: [OrderItemResponseDto] }) items: OrderItemResponseDto[];
}

export class TableSessionCustomerResponseDto implements TableSessionCustomerContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) sequence: number;
  @ApiProperty({ type: String, nullable: true }) name: string | null;
  @ApiProperty({ description: 'Nombre del cliente o etiqueta automática.' })
  displayName: string;
  @ApiProperty({
    example: '47.50',
    description: 'Total provisional de unidades no canceladas.',
  })
  total: string;
  @ApiProperty({ example: '35.00', description: 'Total de unidades entregadas.' })
  payableAmount: string;
  @ApiProperty({ enum: ['PENDING', 'READY', 'ZERO', 'PAID'] })
  paymentStatus: 'PENDING' | 'READY' | 'ZERO' | 'PAID';
  @ApiProperty({ type: () => CustomerPaymentRecordDto, nullable: true })
  payment: CustomerPaymentRecordDto | null;
  @ApiProperty({ type: [OrderResponseDto] }) orders: OrderResponseDto[];
}
export class CustomerPaymentRecordDto implements CustomerPaymentRecordContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: '35.00' }) amount: string;
  @ApiProperty({ enum: PaymentMethod }) method: PaymentMethod;
  @ApiProperty({ type: String, format: 'date-time' }) paidAt: Date;
}
export class CreateCustomerPaymentInputDto implements CreateCustomerPaymentContract {
  @ApiProperty({ enum: PaymentMethod }) method: PaymentMethod;
}
export class CustomerPaymentResponseDto implements CustomerPaymentResponseContract {
  @ApiProperty({ nullable: true }) paymentId: string | null;
  @ApiProperty({ format: 'uuid' }) customerId: string;
  @ApiProperty({ example: '35.00' }) amount: string;
  @ApiProperty({ enum: PaymentMethod, nullable: true }) method: PaymentMethod | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paidAt: Date | null;
  @ApiProperty() resolvedWithoutPayment: boolean;
}
export class OpenTableSessionResponseDto implements OpenTableSessionContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, format: 'date-time' }) openedAt: Date;
  @ApiProperty({ type: [TableSessionCustomerResponseDto] })
  customers: TableSessionCustomerResponseDto[];
}
export class TableSessionDetailResponseDto implements TableSessionDetailContract {
  @ApiProperty({ format: 'uuid' }) tableId: string;
  @ApiProperty({ type: OpenTableSessionResponseDto, nullable: true })
  session: OpenTableSessionResponseDto | null;
}

export class CatalogSnapshotProductDto implements CatalogSnapshotProductContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ example: '12.50' }) precio: string;
  @ApiProperty({
    enum: ['BEBIDA', 'EXTRA', 'PLATO_FONDO', 'POSTRE', 'MENU', 'BEBIDA_MENU'],
  })
  tipo: ProductTypeContract;
  @ApiProperty({ type: String, nullable: true }) descripcion: string | null;
  @ApiProperty({ type: String, nullable: true }) imageUrl: string | null;
}
export class CatalogSnapshotResponseDto implements CatalogSnapshotContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: [CatalogSnapshotProductDto] })
  products: CatalogSnapshotProductDto[];
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}
export class CreateTableOrderInputDto
  extends OrderItemsInputDto
  implements CreateTableOrderContract
{
  @ApiProperty({ format: 'uuid' }) snapshotId: string;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cliente existente en la atención; excluye customerName.',
  })
  customerId?: string;
  @ApiPropertyOptional({
    description: 'Nombre opcional para un cliente nuevo; excluye customerId.',
  })
  customerName?: string;
}
export class CreatedCustomerDto implements CreatedCustomerContract {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) tableSessionId: string;
  @ApiProperty({ type: 'integer' }) sequence: number;
  @ApiProperty({ type: String, nullable: true }) name: string | null;
}
export class CreateTableOrderResponseDto implements CreateTableOrderResponseContract {
  @ApiProperty({ format: 'uuid' }) sessionId: string;
  @ApiProperty({ type: CreatedCustomerDto }) customer: CreatedCustomerDto;
  @ApiProperty({ type: OrderResponseDto }) order: OrderResponseDto;
}
