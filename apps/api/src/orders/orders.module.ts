import { CatalogSnapshotController } from './controllers/catalog-snapshot.controller.js';
import { CreateCatalogSnapshotHandler } from './commands/create-catalog-snapshot/create-catalog-snapshot.handler.js';
import { CreateTableOrderHandler } from './commands/create-table-order/create-table-order.handler.js';
import { Module } from '@nestjs/common';
import { CreateOrderHandler } from './commands/create-order/create-order.handler.js';
import { AddOrderItemsHandler } from './commands/add-order-items/add-order-items.handler.js';
import { GetOrderHandler } from './queries/get-order/get-order.handler.js';
import { ListOrdersHandler } from './queries/list-orders/list-orders.handler.js';
import { OrdersController } from './controllers/orders.controller.js';
import { TableSessionOrdersController } from './controllers/table-session-orders.controller.js';
import { TableSessionController } from './controllers/table-session.controller.js';
import { TableSessionPaymentsController } from './controllers/table-session-payments.controller.js';
import { GetTableSessionHandler } from './queries/get-table-session/get-table-session.handler.js';
import { OrdersReadGuard } from './guards/orders-read.guard.js';
import { OrdersGuard } from './guards/orders.guard.js';
import { KitchenController } from './controllers/kitchen.controller.js';
import { KitchenGuard } from './guards/kitchen.guard.js';
import { ListKitchenItemsHandler } from './queries/list-kitchen-items/list-kitchen-items.handler.js';
import { AdvanceOrderItemHandler } from './commands/advance-order-item/advance-order-item.handler.js';
import { CancelOrderItemsHandler } from './commands/cancel-order-items/cancel-order-items.handler.js';
import { PayCustomerAccountHandler } from './commands/pay-customer-account/pay-customer-account.handler.js';
import { AuthModule } from '../auth/auth.module.js';
import { KitchenGateway } from './realtime/kitchen.gateway.js';
import { KitchenEvents } from './realtime/kitchen-events.service.js';
import { PaymentTicketsController } from './controllers/payment-tickets.controller.js';
import { PaymentTicketService } from './tickets/payment-ticket.service.js';
import { PaymentHistoryController } from './controllers/payment-history.controller.js';
import { ListPaymentHistoryService } from './queries/list-payment-history/list-payment-history.service.js';
import { ListUsersAdminGuard } from '../users/guards/list-users-admin.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [
    OrdersController,
    TableSessionOrdersController,
    TableSessionController,
    TableSessionPaymentsController,
    PaymentTicketsController,
    PaymentHistoryController,
    CatalogSnapshotController,
    KitchenController,
  ],
  providers: [
    CreateCatalogSnapshotHandler,
    CreateTableOrderHandler,
    OrdersGuard,
    OrdersReadGuard,
    GetTableSessionHandler,
    CreateOrderHandler,
    AddOrderItemsHandler,
    GetOrderHandler,
    ListOrdersHandler,
    KitchenGuard,
    ListKitchenItemsHandler,
    AdvanceOrderItemHandler,
    CancelOrderItemsHandler,
    PayCustomerAccountHandler,
    PaymentTicketService,
    ListPaymentHistoryService,
    ListUsersAdminGuard,
    KitchenGateway,
    KitchenEvents,
  ],
})
export class OrdersModule {}
