import type {
  CatalogSnapshotProductDto,
  CatalogSnapshotResponseDto,
  CancelOrderItemsInputDto,
  CancelOrderItemsResponseDto,
  CreateOrderLineDto,
  CreateCustomerPaymentDto,
  CustomerPaymentResponseDto,
  CreateTableOrderDto,
  CreateTableOrderResponseDto,
  CreatedCustomerDto,
  MenuSelectionResponseDto,
  OpenTableSessionResponseDto,
  OrderItemResponseDto,
  OrderItemStatus,
  OrderResponseDto,
  TableSessionCustomerResponseDto,
  TableSessionDetailResponseDto,
} from '@restaurante/contracts';

export type EstadoUnidadPedido = OrderItemStatus;
export type SeleccionMenu = MenuSelectionResponseDto;

export type UnidadPedido = Omit<OrderItemResponseDto, 'deliveredAt' | 'cancelledAt' | 'createdAt' | 'updatedAt'> & {
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DatosAnulacion = CancelOrderItemsInputDto;
export type ResultadoAnulacion = CancelOrderItemsResponseDto;
export type DatosPagoCliente = CreateCustomerPaymentDto;
export type ResultadoPagoCliente = CustomerPaymentResponseDto;

export type PedidoMesa = Omit<OrderResponseDto, 'createdAt' | 'items'> & {
  createdAt: string;
  items: UnidadPedido[];
};

export type ClienteAtencion = Omit<TableSessionCustomerResponseDto, 'orders'> & {
  orders: PedidoMesa[];
};

type SesionAbierta = Omit<OpenTableSessionResponseDto, 'openedAt' | 'customers'> & {
  openedAt: string;
  customers: ClienteAtencion[];
};

export type DetalleAtencionMesa = Omit<TableSessionDetailResponseDto, 'session'> & {
  session: SesionAbierta | null;
};

export type ProductoInstantanea = CatalogSnapshotProductDto;

export type InstantaneaCatalogo = Omit<CatalogSnapshotResponseDto, 'createdAt' | 'products'> & {
  createdAt: string;
  products: ProductoInstantanea[];
};

export type LineaNuevoPedido = CreateOrderLineDto;
export type DatosNuevoPedido = CreateTableOrderDto;
export type ClienteCreado = CreatedCustomerDto;

export type PedidoCreado = Omit<CreateTableOrderResponseDto, 'order'> & {
  order: PedidoMesa;
};
