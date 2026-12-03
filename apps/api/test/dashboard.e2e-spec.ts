import { TokenService } from '@nestjs/authentication';
import { VersioningType, type INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { User } from '../src/auth/entities/user.entity.js';
import { ExternalIdentity } from '../src/auth/entities/external-identity.entity.js';
import { OidcFlow } from '../src/auth/entities/oidc-flow.entity.js';
import { Person } from '../src/users/entities/person.entity.js';
import { UserRole } from '../src/users/enums/user-role.enum.js';
import { Product } from '../src/products/entities/product.entity.js';
import { ProductType } from '../src/products/enums/product-type.enum.js';
import { Zone } from '../src/dining/entities/zone.entity.js';
import { DiningTable } from '../src/dining/entities/dining-table.entity.js';
import { TableSession } from '../src/dining/entities/table-session.entity.js';
import { TableSessionCustomer } from '../src/orders/entities/table-session-customer.entity.js';
import { Order } from '../src/orders/entities/order.entity.js';
import { OrderItem } from '../src/orders/entities/order-item.entity.js';
import { CatalogSnapshot } from '../src/orders/entities/catalog-snapshot.entity.js';
import { MenuSelection } from '../src/orders/entities/menu-selection.entity.js';
import { Payment } from '../src/orders/entities/payment.entity.js';
import { PaymentMethod } from '../src/orders/enums/payment-method.enum.js';
import { OrderItemStatus } from '../src/orders/enums/order-item-status.enum.js';

describe('dashboard HTTP en base temporal exclusiva', () => {
  let app: INestApplication;
  let db: DataSource;
  let admin: DataSource;
  let createdDatabase = false;
  const database = `dashboard_e2e_${randomUUID().replaceAll('-', '')}`;
  const connection = {
    type: 'postgres' as const,
    host: process.env.TEST_DB_HOST ?? 'localhost',
    port: Number(process.env.TEST_DB_PORT ?? 5432),
    username: process.env.TEST_DB_USERNAME ?? 'restaurante',
    password: process.env.TEST_DB_PASSWORD ?? 'restaurante',
  };
  const tokens = new Map<UserRole, string>();
  const path = '/api/v1/dashboard/summary';
  let now: Date;
  let start: Date;
  let last: Date;
  let tomorrow: Date;
  let yesterday: Date;
  const summary = () =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${tokens.get(UserRole.ADMIN)}`);

  beforeAll(async () => {
    admin = await new DataSource({
      ...connection,
      database: 'postgres',
    }).initialize();
    const [clock] = await admin.query('SELECT CURRENT_TIMESTAMP AS now');
    now = new Date(clock.now);
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    start = new Date(`${localDate}T00:00:00-05:00`);
    tomorrow = new Date(start.getTime() + 86400000);
    last = new Date(tomorrow.getTime() - 1);
    yesterday = new Date(start.getTime() - 1);
    await admin.query(`CREATE DATABASE "${database}"`);
    createdDatabase = true;
    db = await new DataSource({
      ...connection,
      database,
      synchronize: true,
      entities: [
        User,
        ExternalIdentity,
        OidcFlow,
        Person,
        Product,
        Zone,
        DiningTable,
        TableSession,
        TableSessionCustomer,
        CatalogSnapshot,
        Order,
        OrderItem,
        MenuSelection,
        Payment,
      ],
    }).initialize();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDataSourceToken())
      .useValue(db)
      .compile();
    app = module.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();
    for (const role of Object.values(UserRole)) {
      const user = await db.getRepository(User).save({
        id: randomUUID(),
        email: `${randomUUID()}@example.com`,
        role,
        passwordHash: 'unused',
      });
      tokens.set(
        role,
        (await app.get(TokenService).issue(user.id)).accessToken,
      );
    }
  }, 30000);

  afterAll(async () => {
    try {
      await app?.close();
      if (db?.isInitialized) await db.destroy();
      if (createdDatabase)
        await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    } finally {
      if (admin?.isInitialized) await admin.destroy();
    }
  });

  it('requiere JWT y permite el resumen únicamente a ADMIN', async () => {
    await request(app.getHttpServer()).get(path).expect(401);
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
    for (const role of Object.values(UserRole).filter(
      (role) => role !== UserRole.ADMIN,
    )) {
      await request(app.getHttpServer())
        .get(path)
        .set('Authorization', `Bearer ${tokens.get(role)}`)
        .expect(403);
    }
    expect((await summary().expect(200)).body).toEqual({
      tables: { free: 0, occupied: 0 },
      activeProducts: 0,
      orders: { pending: 0, deliveredToday: 0 },
      salesCollectedToday: '0.00',
    });
  });

  it('agrega mesas, catálogo, pedidos y pagos con límites del día de Lima', async () => {
    const zone = await db.getRepository(Zone).save({ name: 'Dashboard' });
    const table = async (number: number, active = true, outOfService = false) =>
      db.getRepository(DiningTable).save({
        zoneId: zone.id,
        number,
        active,
        outOfService,
        capacity: 4,
        positionX: 0,
        positionY: 0,
      });
    const free = await table(1);
    const occupied = await table(2);
    await table(3, false);
    await table(4, true, true);
    const excludedOccupied = await table(5, true, true);
    const inactiveOccupied = await table(6, false);
    // Closed sessions never prevent a table from being free, even if repeated.
    for (const daysBefore of [3, 2]) {
      await db.getRepository(TableSession).save({
        tableId: free.id,
        partySize: 1,
        openedAt: new Date(start.getTime() - daysBefore * 86400000),
        closedAt: start,
      });
    }
    const openSession = await db.getRepository(TableSession).save({
      tableId: occupied.id,
      partySize: 1,
      openedAt: yesterday,
    });
    for (const excluded of [excludedOccupied, inactiveOccupied]) {
      await db.getRepository(TableSession).save({
        tableId: excluded.id,
        partySize: 1,
        openedAt: yesterday,
      });
    }
    const closedSession = await db.getRepository(TableSession).save({
      tableId: free.id,
      partySize: 1,
      openedAt: yesterday,
      closedAt: now,
    });
    const product = await db.getRepository(Product).save({
      nombre: 'Plato',
      precio: '10.00',
      tipo: ProductType.PLATO_FONDO,
    });
    await db.getRepository(Product).save([
      { nombre: 'Bebida activa', precio: '2.00', tipo: ProductType.BEBIDA },
      {
        nombre: 'No disponible',
        precio: '2.00',
        tipo: ProductType.POSTRE,
        disponible: false,
      },
      {
        nombre: 'Dado de baja',
        precio: '2.00',
        tipo: ProductType.POSTRE,
        deletedAt: yesterday,
      },
    ]);
    let sequence = 0;
    const order = async (
      items: Array<[OrderItemStatus, Date?]>,
      session = openSession,
    ) => {
      const customer = await db.getRepository(TableSessionCustomer).save({
        tableSessionId: session.id,
        sequence: ++sequence,
      });
      const created = await db.getRepository(Order).save({
        tableSessionId: session.id,
        customerId: customer.id,
        createdAt: yesterday,
      });
      await db.getRepository(OrderItem).save(
        items.map(([status, deliveredAt]) => ({
          orderId: created.id,
          productId: product.id,
          productName: product.nombre,
          unitPrice: product.precio,
          status,
          deliveredAt: deliveredAt ?? null,
        })),
      );
      return customer;
    };
    await order([
      [OrderItemStatus.PENDING],
      [OrderItemStatus.PENDING],
      [OrderItemStatus.DELIVERED, start],
    ]);
    await order([[OrderItemStatus.IN_PREPARATION]]);
    await order([[OrderItemStatus.READY]]);
    // Historical orders from closed sessions are not current pending orders.
    await order([[OrderItemStatus.PENDING]], closedSession);
    await order([
      [OrderItemStatus.DELIVERED, start],
      [OrderItemStatus.DELIVERED, last],
      [OrderItemStatus.CANCELLED],
    ]);
    await order([[OrderItemStatus.DELIVERED, now]], closedSession);
    await order([
      [OrderItemStatus.DELIVERED, yesterday],
      [OrderItemStatus.DELIVERED, start],
    ]);
    await order([[OrderItemStatus.DELIVERED, tomorrow]]);
    await order([[OrderItemStatus.CANCELLED], [OrderItemStatus.CANCELLED]]);
    for (const [paidAt, amount, method] of [
      [start, '0.10', PaymentMethod.CASH],
      [last, '0.20', PaymentMethod.YAPE],
      [yesterday, '100.00', PaymentMethod.CASH],
      [tomorrow, '200.00', PaymentMethod.YAPE],
    ] as const) {
      const customer = await db.getRepository(TableSessionCustomer).save({
        tableSessionId: closedSession.id,
        sequence: ++sequence,
      });
      await db.getRepository(Payment).save({
        tableSessionCustomerId: customer.id,
        paidAt,
        amount,
        method,
      });
    }
    expect((await summary().expect(200)).body).toEqual({
      tables: { free: 1, occupied: 1 },
      activeProducts: 2,
      orders: { pending: 3, deliveredToday: 2 },
      salesCollectedToday: '0.30',
    });
  });

  it('protege el ranking y valida el periodo solicitado', async () => {
    const topPath = '/api/v1/dashboard/top-products';
    await request(app.getHttpServer()).get(topPath).expect(401);
    for (const role of Object.values(UserRole).filter(
      (role) => role !== UserRole.ADMIN,
    )) {
      await request(app.getHttpServer())
        .get(topPath)
        .set('Authorization', `Bearer ${tokens.get(role)}`)
        .expect(403);
    }
    for (const period of ['DAY', 'week', '', 'WEEK&period=MONTH']) {
      const query = period.includes('&')
        ? `?period=${period}`
        : `?period=${encodeURIComponent(period)}`;
      await request(app.getHttpServer())
        .get(`${topPath}${query}`)
        .set('Authorization', `Bearer ${tokens.get(UserRole.ADMIN)}`)
        .expect(400);
    }
  });

  it('devuelve límites inclusivos de Lima, ranking determinista y hasta diez platos', async () => {
    // Keep this fixture independent of the delivered units in the summary scenario.
    await db.getRepository(OrderItem).createQueryBuilder().delete().execute();
    const top = (period?: string) =>
      request(app.getHttpServer())
        .get(
          `/api/v1/dashboard/top-products${period ? `?period=${period}` : ''}`,
        )
        .set('Authorization', `Bearer ${tokens.get(UserRole.ADMIN)}`);
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const local = new Date(`${date}T00:00:00Z`);
    const format = (value: Date) => value.toISOString().slice(0, 10);
    const monday = new Date(local);
    monday.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
    const bounds = {
      WEEK: [monday, new Date(monday.getTime() + 7 * 86400000)],
      MONTH: [
        new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1)),
        new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1)),
      ],
      YEAR: [
        new Date(Date.UTC(local.getUTCFullYear(), 0, 1)),
        new Date(Date.UTC(local.getUTCFullYear() + 1, 0, 1)),
      ],
    };
    for (const [period, [begin, end]] of Object.entries(bounds)) {
      const empty = await top(period).expect(200);
      expect(empty.body).toEqual({
        period,
        startDate: format(begin),
        endDate: format(new Date(end.getTime() - 86400000)),
        items: [],
      });
    }
    const zone = await db.getRepository(Zone).save({ name: 'Ranking' });
    const table = await db
      .getRepository(DiningTable)
      .save({
        zoneId: zone.id,
        number: 1,
        capacity: 4,
        positionX: 0,
        positionY: 0,
      });
    const session = await db
      .getRepository(TableSession)
      .save({ tableId: table.id, partySize: 1 });
    const customer = await db
      .getRepository(TableSessionCustomer)
      .save({ tableSessionId: session.id, sequence: 1 });
    const order = await db
      .getRepository(Order)
      .save({ tableSessionId: session.id, customerId: customer.id });
    const product = async (nombre: string, tipo: ProductType) =>
      db.getRepository(Product).save({ nombre, tipo, precio: '10.00' });
    const add = async (
      p: Product,
      deliveredAt: Date,
      count = 1,
      status: OrderItemStatus = OrderItemStatus.DELIVERED,
    ) => {
      await db
        .getRepository(OrderItem)
        .save(
          Array.from({ length: count }, () => ({
            orderId: order.id,
            productId: p.id,
            productName: p.nombre,
            unitPrice: p.precio,
            status,
            deliveredAt:
              status === OrderItemStatus.DELIVERED ? deliveredAt : null,
          })),
        );
    };
    const [first, sameName, menu, dessert] = await Promise.all([
      product('A plato', ProductType.PLATO_FONDO),
      product('A plato', ProductType.PLATO_FONDO),
      product('B menú', ProductType.MENU),
      product('C postre', ProductType.POSTRE),
    ]);
    await add(first, now, 3);
    await add(sameName, now, 3);
    await add(menu, now, 2);
    await add(dessert, now);
    for (const tipo of [
      ProductType.BEBIDA,
      ProductType.BEBIDA_MENU,
      ProductType.EXTRA,
    ])
      await add(await product(`Excluir ${tipo}`, tipo), now, 20);
    await add(first, now, 20, OrderItemStatus.READY);
    await add(first, now, 20, OrderItemStatus.CANCELLED);
    for (let i = 0; i < 8; i++)
      await add(await product(`Z ${i}`, ProductType.POSTRE), now);
    const result = (await top().expect(200)).body;
    expect(result.period).toBe('WEEK');
    expect(result.items).toHaveLength(10);
    expect(result.items.slice(0, 4)).toEqual([
      ...[first, sameName]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((p) => ({
          productId: p.id,
          productName: p.nombre,
          deliveredUnits: 3,
        })),
      { productId: menu.id, productName: menu.nombre, deliveredUnits: 2 },
      { productId: dessert.id, productName: dessert.nombre, deliveredUnits: 1 },
    ]);
    // Each period includes midnight at its start and excludes midnight after its end.
    for (const [period, [begin, end]] of Object.entries(bounds)) {
      const boundaryProduct = await product(
        `Límite ${period}`,
        ProductType.PLATO_FONDO,
      );
      const beginInstant = new Date(`${format(begin)}T00:00:00-05:00`);
      const endInstant = new Date(`${format(end)}T00:00:00-05:00`);
      await add(boundaryProduct, new Date(beginInstant.getTime() - 1), 10);
      await add(boundaryProduct, beginInstant, 4);
      await add(boundaryProduct, new Date(endInstant.getTime() - 1), 4);
      await add(boundaryProduct, endInstant, 10);
      const response = (await top(period).expect(200)).body;
      expect(
        response.items.find(
          (item: { productId: string }) =>
            item.productId === boundaryProduct.id,
        ),
      ).toEqual({
        productId: boundaryProduct.id,
        productName: boundaryProduct.nombre,
        deliveredUnits: 8,
      });
    }
  });
});
