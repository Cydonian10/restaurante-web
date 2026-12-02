import { TokenService } from '@nestjs/authentication';
import {
  StandardSchemaValidationPipe,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { WsAdapter } from '@nestjs/platform-ws';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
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
import { CatalogSnapshot } from '../src/orders/entities/catalog-snapshot.entity.js';
import { OrderItem } from '../src/orders/entities/order-item.entity.js';
import { MenuSelection } from '../src/orders/entities/menu-selection.entity.js';
import { Payment } from '../src/orders/entities/payment.entity.js';
import { OrderItemStatus } from '../src/orders/enums/order-item-status.enum.js';

describe('órdenes HTTP en base temporal exclusiva', () => {
  let app: INestApplication;
  let db: DataSource;
  let admin: DataSource;
  let createdDatabase = false;
  const database = `orders_e2e_${randomUUID().replaceAll('-', '')}`;
  const connection = {
    type: 'postgres' as const,
    host: process.env.TEST_DB_HOST ?? 'localhost',
    port: Number(process.env.TEST_DB_PORT ?? 5432),
    username: process.env.TEST_DB_USERNAME ?? 'restaurante',
    password: process.env.TEST_DB_PASSWORD ?? 'restaurante',
  };
  const tokens = new Map<UserRole, string>();
  const userIds = new Map<UserRole, string>();
  let session: TableSession;
  let menu: Product;
  let extra: Product;
  let drink: Product;
  const base = '/api/v1';
  const auth = (role: UserRole = UserRole.ADMIN) => `Bearer ${tokens.get(role)}`;
  const payload = () => ({ items: [{ productId: menu.id, quantity: 1 }] });
  const deliver = async (itemId: string) => {
    const path = `${base}/kitchen/items/${itemId}/status`;
    await request(app.getHttpServer())
      .patch(path)
      .set('Authorization', auth(UserRole.COCINA))
      .send({ status: 'IN_PREPARATION' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(path)
      .set('Authorization', auth(UserRole.COCINA))
      .send({ status: 'READY' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(path)
      .set('Authorization', auth(UserRole.MOZO))
      .send({ status: 'DELIVERED' })
      .expect(200);
  };

  beforeAll(async () => {
    admin = await new DataSource({
      ...connection,
      database: 'postgres',
    }).initialize();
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
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    for (const role of Object.values(UserRole)) {
      const user = await db.getRepository(User).save({
        id: randomUUID(),
        email: `${randomUUID()}@example.com`,
        role,
        passwordHash: 'unused',
      });
      userIds.set(role, user.id);
      tokens.set(
        role,
        (await app.get(TokenService).issue(user.id)).accessToken,
      );
    }
  }, 30000);

  beforeEach(async () => {
    const zone = await db.getRepository(Zone).save({ name: randomUUID() });
    const table = await db.getRepository(DiningTable).save({
      zoneId: zone.id,
      number: 1,
      capacity: 4,
      positionX: 0,
      positionY: 0,
    });
    session = await db
      .getRepository(TableSession)
      .save({ tableId: table.id, partySize: 2 });
    const products = db.getRepository(Product);
    menu = await products.save({
      nombre: 'Menú original',
      precio: '12.50',
      tipo: ProductType.MENU,
    });
    extra = await products.save({
      nombre: 'Extra',
      precio: '4.00',
      tipo: ProductType.EXTRA,
    });
    drink = await products.save({
      nombre: 'Bebida menú',
      precio: '2.50',
      tipo: ProductType.BEBIDA_MENU,
    });
  });

  afterEach(async () => {
    if (db?.isInitialized)
      await db.query(
        'TRUNCATE order_catalog_snapshots, menu_selections, order_items, orders, table_session_customers, payments, table_sessions, dining_tables, zones, products CASCADE',
      );
  });
  afterAll(async () => {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (admin?.isInitialized) {
      if (createdDatabase)
        await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
      await admin.destroy();
    }
  });

  it('vincula pedidos al cliente de la misma atención y evita identificadores duplicados', async () => {
    const customers = db.getRepository(TableSessionCustomer);
    const customer = await customers.save({
      tableSessionId: session.id,
      sequence: 1,
      name: null,
    });
    await expect(
      customers.save({ tableSessionId: session.id, sequence: 1, name: 'Otro' }),
    ).rejects.toThrow();
    const zone = await db.getRepository(Zone).save({ name: randomUUID() });
    const otherTable = await db
      .getRepository(DiningTable)
      .save({
        zoneId: zone.id,
        number: 2,
        capacity: 4,
        positionX: 0,
        positionY: 0,
      });
    const otherSession = await db
      .getRepository(TableSession)
      .save({ tableId: otherTable.id, partySize: 1 });
    await expect(
      db
        .getRepository(Order)
        .save({ tableSessionId: otherSession.id, customerId: customer.id }),
    ).rejects.toThrow();
    await expect(
      db
        .getRepository(Order)
        .save({ tableSessionId: session.id, customerId: customer.id }),
    ).resolves.toMatchObject({ customerId: customer.id });
  });

  it('publica los cuatro endpoints y contratos de órdenes en OpenAPI', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    const nested = document.paths[`${base}/table-sessions/{id}/orders`];
    const order = document.paths[`${base}/orders/{id}`];
    const items = document.paths[`${base}/orders/{id}/items`];
    for (const operation of [
      nested?.get,
      nested?.post,
      order?.get,
      items?.post,
    ]) {
      expect(operation).toBeDefined();
      expect(operation?.security).toContainEqual({ bearer: [] });
      expect(operation?.responses).toHaveProperty('401');
      expect(operation?.responses).toHaveProperty('403');
      expect(operation?.responses).toHaveProperty('404');
    }
    expect(nested?.post?.responses).toHaveProperty('409');
    expect(items?.post?.responses).toHaveProperty('409');
    expect(nested?.post?.requestBody).toMatchObject({
      content: {
        'application/json': {
          schema: {
            required: ['items'],
            properties: { items: { type: 'array', minItems: 1 } },
          },
        },
      },
    });
    expect(document.components?.schemas?.OrderResponseDto).toBeDefined();
  });

  it('crea varias órdenes, agrega unidades y conserva nombre/precio y selecciones en consultas', async () => {
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send({
        items: [
          {
            productId: menu.id,
            quantity: 3,
            selections: [
              { extraProductId: extra.id },
              { drinkProductId: drink.id },
              { extraProductId: extra.id, drinkProductId: drink.id },
            ],
          },
        ],
      })
      .expect(201);
    const orderId = created.body.id;
    expect(created.body.items).toHaveLength(3);
    expect(await db.getRepository(OrderItem).countBy({ orderId })).toBe(3);
    expect(await db.getRepository(MenuSelection).count()).toBe(3);
    const second = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth(UserRole.MOZO))
      .send(payload())
      .expect(201);
    await db
      .getRepository(Product)
      .update(menu.id, { nombre: 'Menú nuevo', precio: '15.00' });
    await db.getRepository(OrderItem).update(created.body.items[0].id, {
      status: OrderItemStatus.DELIVERED,
      deliveredAt: new Date(),
    });
    await db
      .getRepository(OrderItem)
      .update(created.body.items[1].id, { status: OrderItemStatus.CANCELLED });
    await request(app.getHttpServer())
      .post(`${base}/orders/${orderId}/items`)
      .set('Authorization', auth(UserRole.MOZO))
      .send(payload())
      .expect(201);
    const detail = await request(app.getHttpServer())
      .get(`${base}/orders/${orderId}`)
      .set('Authorization', auth())
      .expect(200);
    expect(detail.body.items).toHaveLength(4);
    expect(
      detail.body.items.filter(
        (item: { unitPrice: string }) => item.unitPrice === '12.50',
      ),
    ).toHaveLength(3);
    expect(detail.body.items).toContainEqual(
      expect.objectContaining({
        productName: 'Menú nuevo',
        unitPrice: '15.00',
        status: 'PENDING',
      }),
    );
    expect(detail.body.items).toContainEqual(
      expect.objectContaining({
        menuSelection: expect.objectContaining({
          extraProductId: extra.id,
          drinkProductId: null,
        }),
      }),
    );
    await db
      .getRepository(TableSession)
      .update(session.id, { closedAt: new Date() });
    const list = await request(app.getHttpServer())
      .get(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .expect(200);
    expect(list.body.map((order: { id: string }) => order.id).sort()).toEqual(
      [orderId, second.body.id].sort(),
    );
    await request(app.getHttpServer())
      .get(`${base}/orders/${orderId}`)
      .set('Authorization', auth())
      .expect(200);
  });

  it('revierte toda la creación y agregado ante productos y selecciones inválidos', async () => {
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    for (const invalidLine of [
      { productId: randomUUID(), quantity: 1 },
      {
        productId: menu.id,
        quantity: 1,
        selections: [{ extraProductId: drink.id }],
      },
      {
        productId: menu.id,
        quantity: 1,
        selections: [{ drinkProductId: extra.id }],
      },
      {
        productId: extra.id,
        quantity: 1,
        selections: [{ extraProductId: extra.id }],
      },
    ]) {
      for (const path of [
        `table-sessions/${session.id}/orders`,
        `orders/${created.body.id}/items`,
      ]) {
        await request(app.getHttpServer())
          .post(`${base}/${path}`)
          .set('Authorization', auth())
          .send({ items: [...payload().items, invalidLine] })
          .expect(400);
        expect(await db.getRepository(Order).count()).toBe(1);
        expect(await db.getRepository(OrderItem).count()).toBe(1);
        expect(await db.getRepository(MenuSelection).count()).toBe(0);
      }
    }
    for (const change of [
      { disponible: false },
      { disponible: true, deletedAt: new Date() },
    ]) {
      await db.getRepository(Product).update(menu.id, change);
      await request(app.getHttpServer())
        .post(`${base}/orders/${created.body.id}/items`)
        .set('Authorization', auth())
        .send(payload())
        .expect(400);
      expect(await db.getRepository(OrderItem).count()).toBe(1);
    }
  });

  it('responde 404, 409 y 400 sin escrituras y permite listar una atención vacía', async () => {
    await request(app.getHttpServer())
      .get(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .expect(200, []);
    for (const path of [
      `orders/${randomUUID()}`,
      `table-sessions/${randomUUID()}/orders`,
    ])
      await request(app.getHttpServer())
        .get(`${base}/${path}`)
        .set('Authorization', auth())
        .expect(404);
    for (const path of [
      `orders/${randomUUID()}/items`,
      `table-sessions/${randomUUID()}/orders`,
    ])
      await request(app.getHttpServer())
        .post(`${base}/${path}`)
        .set('Authorization', auth())
        .send(payload())
        .expect(404);
    for (const body of [
      { items: [] },
      { items: [{ productId: menu.id, quantity: 0 }] },
      { items: [{ productId: menu.id, quantity: 1.2 }] },
      { items: [{ productId: menu.id, quantity: 1, selections: [{}, {}] }] },
    ])
      await request(app.getHttpServer())
        .post(`${base}/table-sessions/${session.id}/orders`)
        .set('Authorization', auth())
        .send(body)
        .expect(400);
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await db
      .getRepository(TableSession)
      .update(session.id, { closedAt: new Date() });
    for (const path of [
      `orders/${created.body.id}/items`,
      `table-sessions/${session.id}/orders`,
    ])
      await request(app.getHttpServer())
        .post(`${base}/${path}`)
        .set('Authorization', auth())
        .send(payload())
        .expect(409);
    expect(await db.getRepository(Order).count()).toBe(1);
    expect(await db.getRepository(OrderItem).count()).toBe(1);
  });

  it('separa permisos de lectura y escritura para pedidos y atención', async () => {
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    for (const path of [
      `orders/${created.body.id}`,
      `table-sessions/${session.id}/orders`,
      `dining/tables/${session.tableId}/session`,
    ]) {
      await request(app.getHttpServer()).get(`${base}/${path}`).expect(401);
      for (const role of [UserRole.ADMIN, UserRole.MOZO, UserRole.COCINA])
        await request(app.getHttpServer())
          .get(`${base}/${path}`)
          .set('Authorization', auth(role))
          .expect(200);
      for (const role of [UserRole.ATENCION, UserRole.CLIENTE])
        await request(app.getHttpServer())
          .get(`${base}/${path}`)
          .set('Authorization', auth(role))
          .expect(403);
    }
    for (const path of [
      `orders/${created.body.id}/items`,
      `table-sessions/${session.id}/orders`,
    ]) {
      for (const role of [UserRole.ATENCION, UserRole.CLIENTE, UserRole.COCINA])
        await request(app.getHttpServer())
          .post(`${base}/${path}`)
          .set('Authorization', auth(role))
          .send(payload())
          .expect(403);
      for (const role of [UserRole.ADMIN, UserRole.MOZO])
        await request(app.getHttpServer())
          .post(`${base}/${path}`)
          .set('Authorization', auth(role))
          .send(payload())
          .expect(201);
    }
  });

  it('genera el ticket de un pago y restringe el historial después del cierre', async () => {
    const order = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await deliver(order.body.items[0].id);
    const payment = await request(app.getHttpServer())
      .post(
        `${base}/table-sessions/${session.id}/customers/${order.body.customerId}/payment`,
      )
      .set('Authorization', auth(UserRole.MOZO))
      .send({ method: 'YAPE' })
      .expect(201);
    expect(payment.body.paymentId).toBeDefined();
    expect(
      (await db.getRepository(TableSession).findOneByOrFail({ id: session.id }))
        .closedAt,
    ).not.toBeNull();
    const ticketPath = `${base}/payments/${payment.body.paymentId}/ticket`;
    for (const role of [UserRole.ADMIN, UserRole.MOZO]) {
      const pdf = await request(app.getHttpServer())
        .get(ticketPath)
        .set('Authorization', auth(role))
        .expect(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');
      expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
    }
    for (const role of [UserRole.COCINA, UserRole.ATENCION, UserRole.CLIENTE])
      await request(app.getHttpServer())
        .get(ticketPath)
        .set('Authorization', auth(role))
        .expect(403);
    await request(app.getHttpServer())
      .get(`${base}/payments/${randomUUID()}/ticket`)
      .set('Authorization', auth())
      .expect(404);
    const history = await request(app.getHttpServer())
      .get(`${base}/payments`)
      .set('Authorization', auth())
      .expect(200);
    expect(history.body).toContainEqual(
      expect.objectContaining({
        id: payment.body.paymentId,
        amount: '12.50',
        method: 'YAPE',
        tableNumber: 1,
      }),
    );
    for (const role of [
      UserRole.MOZO,
      UserRole.COCINA,
      UserRole.ATENCION,
      UserRole.CLIENTE,
    ])
      await request(app.getHttpServer())
        .get(`${base}/payments`)
        .set('Authorization', auth(role))
        .expect(403);
  });

  it('registra un solo pago completo por cliente, permite otras cuentas pendientes y bloquea nuevos productos en cuentas pagadas', async () => {
    const first = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await deliver(first.body.items[0].id);
    const second = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    const path = `${base}/table-sessions/${session.id}/customers/${first.body.customerId}/payment`;
    await request(app.getHttpServer())
      .post(path)
      .send({ method: 'CASH' })
      .expect(401);
    for (const role of [UserRole.COCINA, UserRole.ATENCION, UserRole.CLIENTE])
      await request(app.getHttpServer())
        .post(path)
        .set('Authorization', auth(role))
        .send({ method: 'CASH' })
        .expect(403);
    const paid = await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth(UserRole.MOZO))
      .send({ method: 'YAPE', amount: '0.01' })
      .expect(400);
    expect(paid.body).toBeDefined();
    const concurrentPayments = await Promise.all([
      request(app.getHttpServer())
        .post(path)
        .set('Authorization', auth(UserRole.MOZO))
        .send({ method: 'YAPE' }),
      request(app.getHttpServer())
        .post(path)
        .set('Authorization', auth(UserRole.MOZO))
        .send({ method: 'YAPE' }),
    ]);
    expect(concurrentPayments.map(({ status }) => status).sort()).toEqual([
      201, 409,
    ]);
    const result = concurrentPayments.find(({ status }) => status === 201)!;
    expect(result.body).toMatchObject({ amount: '12.50', method: 'YAPE' });

    const snapshot = await request(app.getHttpServer())
      .post(`${base}/order-catalog-snapshots`)
      .set('Authorization', auth())
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/dining/tables/${session.tableId}/orders`)
      .set('Authorization', auth())
      .send({
        snapshotId: snapshot.body.id,
        customerId: first.body.customerId,
        items: payload().items,
      })
      .expect(409);
    expect(
      await db
        .getRepository(Payment)
        .countBy({ tableSessionCustomerId: first.body.customerId }),
    ).toBe(1);
    expect(
      await db.getRepository(OrderItem).countBy({ orderId: second.body.id }),
    ).toBe(1);
    const newAccount = await request(app.getHttpServer())
      .post(`${base}/dining/tables/${session.tableId}/orders`)
      .set('Authorization', auth())
      .send({ snapshotId: snapshot.body.id, items: payload().items })
      .expect(201);
    expect(newAccount.body.customer.id).not.toBe(first.body.customerId);

    const detail = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth())
      .expect(200);
    expect(detail.body.session.customers).toContainEqual(
      expect.objectContaining({
        id: first.body.customerId,
        paymentStatus: 'PAID',
        payableAmount: '12.50',
        payment: expect.objectContaining({ amount: '12.50', method: 'YAPE' }),
      }),
    );
    expect(
      (await db.getRepository(TableSession).findOneByOrFail({ id: session.id }))
        .closedAt,
    ).toBeNull();
    const zonesWhileOccupied = await request(app.getHttpServer())
      .get(`${base}/dining/zones`)
      .set('Authorization', auth())
      .expect(200);
    expect(
      zonesWhileOccupied.body.flatMap(
        (zone: { tables: { id: string; status: string }[] }) => zone.tables,
      ),
    ).toContainEqual(
      expect.objectContaining({ id: session.tableId, status: 'OCCUPIED' }),
    );
  });

  it('cierra y libera la mesa al completarse dos pagos simultáneos sin duplicar registros', async () => {
    const first = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await deliver(first.body.items[0].id);
    const second = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await deliver(second.body.items[0].id);
    const pay = (customerId: string) =>
      request(app.getHttpServer())
        .post(
          `${base}/table-sessions/${session.id}/customers/${customerId}/payment`,
        )
        .set('Authorization', auth())
        .send({ method: 'CASH' });
    const responses = await Promise.all([
      pay(first.body.customerId),
      pay(second.body.customerId),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(await db.getRepository(Payment).count()).toBe(2);
    expect(
      (await db.getRepository(TableSession).findOneByOrFail({ id: session.id }))
        .closedAt,
    ).toBeInstanceOf(Date);
    const detail = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth())
      .expect(200);
    expect(detail.body.session).toBeNull();
    const zones = await request(app.getHttpServer())
      .get(`${base}/dining/zones`)
      .set('Authorization', auth())
      .expect(200);
    expect(
      zones.body.flatMap(
        (zone: { tables: { id: string; status: string }[] }) => zone.tables,
      ),
    ).toContainEqual(
      expect.objectContaining({ id: session.tableId, status: 'AVAILABLE' }),
    );
  });

  it('cierra la atención sin pago al anular el último producto y conserva el historial', async () => {
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/orders/${created.body.id}/cancellations`)
      .set('Authorization', auth(UserRole.MOZO))
      .send({ reason: 'Cliente se retira' })
      .expect(200);
    const storedSession = await db
      .getRepository(TableSession)
      .findOneByOrFail({ id: session.id });
    expect(storedSession.closedAt).toBeInstanceOf(Date);
    expect(await db.getRepository(Payment).count()).toBe(0);
    expect(
      await db
        .getRepository(OrderItem)
        .findOneByOrFail({ id: created.body.items[0].id }),
    ).toMatchObject({
      status: OrderItemStatus.CANCELLED,
      cancellationReason: 'Cliente se retira',
    });
    const detail = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth())
      .expect(200);
    expect(detail.body.session).toBeNull();
  });

  it('cierra una atención sin pago al entregar el último producto gratuito', async () => {
    await db.getRepository(Product).update(menu.id, { precio: '0.00' });
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await deliver(created.body.items[0].id);
    expect(await db.getRepository(Payment).count()).toBe(0);
    expect(
      (await db.getRepository(TableSession).findOneByOrFail({ id: session.id }))
        .closedAt,
    ).toBeInstanceOf(Date);
    const detail = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth())
      .expect(200);
    expect(detail.body.session).toBeNull();
  });

  it('devuelve clientes separados y total exacto sin unidades canceladas', async () => {
    const first = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send({ items: [{ productId: menu.id, quantity: 3 }] })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    await db
      .getRepository(OrderItem)
      .update(first.body.items[0].id, { status: OrderItemStatus.CANCELLED });
    await db
      .getRepository(OrderItem)
      .update(first.body.items[1].id, {
        status: OrderItemStatus.DELIVERED,
        deliveredAt: new Date(),
      });
    const result = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth(UserRole.MOZO))
      .expect(200);
    expect(result.body.tableId).toBe(session.tableId);
    expect(result.body.session.customers).toHaveLength(2);
    expect(
      result.body.session.customers
        .map((c: { total: string }) => c.total)
        .sort(),
    ).toEqual(['12.50', '25.00']);
    expect(result.body.session.customers[0].orders[0].items).toHaveLength(3);
    await db
      .getRepository(TableSession)
      .update(session.id, { closedAt: new Date() });
    const empty = await request(app.getHttpServer())
      .get(`${base}/dining/tables/${session.tableId}/session`)
      .set('Authorization', auth())
      .expect(200);
    expect(empty.body).toEqual({ tableId: session.tableId, session: null });
    await request(app.getHttpServer())
      .get(`${base}/dining/tables/${randomUUID()}/session`)
      .set('Authorization', auth())
      .expect(404);
  });

  it('espera un cierre concurrente y rechaza el agregado después del commit', async () => {
    const created = await request(app.getHttpServer())
      .post(`${base}/table-sessions/${session.id}/orders`)
      .set('Authorization', auth())
      .send(payload())
      .expect(201);
    const closer = db.createQueryRunner();
    await closer.connect();
    await closer.startTransaction();
    try {
      await closer.manager.getRepository(TableSession).findOne({
        where: { id: session.id },
        lock: { mode: 'pessimistic_write' },
      });
      await closer.manager.update(TableSession, session.id, {
        closedAt: new Date(),
      });
      const pending = request(app.getHttpServer())
        .post(`${base}/orders/${created.body.id}/items`)
        .set('Authorization', auth())
        .send(payload())
        .then((response) => response);
      // Observe the real PostgreSQL lock wait rather than relying on elapsed time.
      let waiting = false;
      for (let attempt = 0; attempt < 100 && !waiting; attempt++) {
        const rows = await db.query(
          "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE '%table_sessions%'",
        );
        waiting = rows.length > 0;
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(waiting).toBe(true);
      await closer.commitTransaction();
      expect((await pending).status).toBe(409);
      expect(await db.getRepository(OrderItem).count()).toBe(1);
    } finally {
      if (closer.isTransactionActive) await closer.rollbackTransaction();
      await closer.release();
    }
  });
  it('conserva precios del snapshot y agrupa nuevos pedidos del mismo cliente', async () => {
    const snapshot = await request(app.getHttpServer())
      .post(`${base}/order-catalog-snapshots`)
      .set('Authorization', auth())
      .send({})
      .expect(201);
    await db.getRepository(Product).update(menu.id, { precio: '99.00' });
    const body = {
      snapshotId: snapshot.body.id,
      customerName: 'Ana',
      items: [
        {
          productId: menu.id,
          quantity: 1,
          selections: [{ extraProductId: extra.id, drinkProductId: drink.id }],
        },
      ],
    };
    const first = await request(app.getHttpServer())
      .post(`${base}/dining/tables/${session.tableId}/orders`)
      .set('Authorization', auth())
      .send(body)
      .expect(201);
    expect(first.body.order.items[0].unitPrice).toBe('12.50');
    const second = await request(app.getHttpServer())
      .post(`${base}/dining/tables/${session.tableId}/orders`)
      .set('Authorization', auth(UserRole.MOZO))
      .send({
        snapshotId: snapshot.body.id,
        customerId: first.body.customer.id,
        items: [{ productId: menu.id, quantity: 1 }],
      })
      .expect(201);
    expect(second.body.customer.id).toBe(first.body.customer.id);
    expect(
      await db
        .getRepository(Order)
        .countBy({ customerId: first.body.customer.id }),
    ).toBe(2);
  });

  it('rechaza snapshot falso y productos agotados sin dejar escrituras', async () => {
    const snapshot = await request(app.getHttpServer())
      .post(`${base}/order-catalog-snapshots`)
      .set('Authorization', auth())
      .send({})
      .expect(201);
    const path = `${base}/dining/tables/${session.tableId}/orders`;
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth())
      .send({
        snapshotId: randomUUID(),
        items: [{ productId: menu.id, quantity: 1 }],
      })
      .expect(404);
    await db.getRepository(Product).update(menu.id, { disponible: false });
    await request(app.getHttpServer())
      .post(path)
      .set('Authorization', auth())
      .send({
        snapshotId: snapshot.body.id,
        items: [{ productId: menu.id, quantity: 1 }],
      })
      .expect(409);
    expect(await db.getRepository(Order).count()).toBe(0);
    expect(await db.getRepository(TableSessionCustomer).count()).toBe(0);
  });

  it('abre una sola atención ante pedidos concurrentes para mesa libre', async () => {
    await db
      .getRepository(TableSession)
      .update(session.id, { closedAt: new Date() });
    const snapshot = await request(app.getHttpServer())
      .post(`${base}/order-catalog-snapshots`)
      .set('Authorization', auth())
      .send({})
      .expect(201);
    const body = {
      snapshotId: snapshot.body.id,
      items: [{ productId: menu.id, quantity: 1 }],
    };
    const results = await Promise.all(
      [1, 2].map(() =>
        request(app.getHttpServer())
          .post(`${base}/dining/tables/${session.tableId}/orders`)
          .set('Authorization', auth())
          .send(body),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.sessionId).toBe(results[1].body.sessionId);
    expect(await db.getRepository(Order).count()).toBe(2);
  });

  describe('anulación de unidades pendientes', () => {
    const create = async (quantity = 1) =>
      request(app.getHttpServer())
        .post(`${base}/table-sessions/${session.id}/orders`)
        .set('Authorization', auth())
        .send({ items: [{ productId: menu.id, quantity }] })
        .expect(201);

    it.each([UserRole.ADMIN, UserRole.MOZO])(
      'permite entregar a %s y deniega cocina mediante HTTP',
      async (role) => {
        const created = await create();
        const id = created.body.items[0].id;
        const path = `${base}/kitchen/items/${id}/status`;
        await request(app.getHttpServer())
          .patch(path)
          .set('Authorization', auth(role))
          .send({ status: 'DELIVERED' })
          .expect(409);
        for (const status of ['IN_PREPARATION', 'READY'])
          await request(app.getHttpServer())
            .patch(path)
            .set('Authorization', auth(UserRole.COCINA))
            .send({ status })
            .expect(200);
        await request(app.getHttpServer())
          .patch(path)
          .set('Authorization', auth(UserRole.COCINA))
          .send({ status: 'DELIVERED' })
          .expect(403);
        expect(
          await db.getRepository(OrderItem).findOneByOrFail({ id }),
        ).toMatchObject({ status: 'READY', deliveredAt: null });
        await request(app.getHttpServer())
          .patch(path)
          .set('Authorization', auth(role))
          .send({ status: 'DELIVERED' })
          .expect(200);
        expect(
          await db.getRepository(OrderItem).findOneByOrFail({ id }),
        ).toMatchObject({ status: 'DELIVERED', deliveredAt: expect.any(Date) });
        const queue = await request(app.getHttpServer())
          .get(`${base}/kitchen/items`)
          .set('Authorization', auth(UserRole.COCINA))
          .expect(200);
        expect(queue.body).toContainEqual(
          expect.objectContaining({ id, status: 'DELIVERED' }),
        );
      },
    );

    it('recarga el detalle con historial y total sin anuladas y la cola sin ellas', async () => {
      const created = await create(2);
      const id = created.body.items[0].id;
      await request(app.getHttpServer())
        .post(`${base}/orders/${created.body.id}/cancellations`)
        .set('Authorization', auth())
        .send({ reason: 'Duplicado', itemIds: [id] })
        .expect(200);
      const detail = await request(app.getHttpServer())
        .get(`${base}/dining/tables/${session.tableId}/session`)
        .set('Authorization', auth())
        .expect(200);
      expect(detail.body.session.customers[0].total).toBe('12.50');
      expect(detail.body.session.customers[0].orders[0].items).toContainEqual(
        expect.objectContaining({
          id,
          status: 'CANCELLED',
          cancellationReason: 'Duplicado',
          cancelledByUserId: userIds.get(UserRole.ADMIN),
          cancelledAt: expect.any(String),
        }),
      );
      const queue = await request(app.getHttpServer())
        .get(`${base}/kitchen/items`)
        .set('Authorization', auth(UserRole.COCINA))
        .expect(200);
      expect(queue.body.map((item: { id: string }) => item.id)).toEqual([
        created.body.items[1].id,
      ]);
    });

    it('exige autenticación, permisos y un motivo no vacío', async () => {
      const created = await create();
      const path = `${base}/orders/${created.body.id}/cancellations`;
      await request(app.getHttpServer())
        .post(path)
        .send({ reason: 'Error' })
        .expect(401);
      for (const role of [
        UserRole.COCINA,
        UserRole.ATENCION,
        UserRole.CLIENTE,
      ]) {
        await request(app.getHttpServer())
          .post(path)
          .set('Authorization', auth(role))
          .send({ reason: 'Error' })
          .expect(403);
      }
      for (const body of [
        {},
        { reason: '' },
        { reason: '   ' },
        { reason: 'Error', itemIds: [] },
      ]) {
        await request(app.getHttpServer())
          .post(path)
          .set('Authorization', auth())
          .send(body)
          .expect(400);
      }
      expect(
        await db
          .getRepository(OrderItem)
          .findOneByOrFail({ id: created.body.items[0].id }),
      ).toMatchObject({
        status: OrderItemStatus.PENDING,
        cancellationReason: null,
        cancelledAt: null,
        cancelledByUserId: null,
      });
    });

    it.each([UserRole.ADMIN, UserRole.MOZO])(
      '%s anula unidades seleccionadas y conserva auditoría',
      async (role) => {
        const created = await create(2);
        const id = created.body.items[0].id;
        const result = await request(app.getHttpServer())
          .post(`${base}/orders/${created.body.id}/cancellations`)
          .set('Authorization', auth(role))
          .send({ reason: '  Error de pedido  ', itemIds: [id] })
          .expect(200);
        expect(result.body).toEqual({
          cancelledItemIds: [id],
          notCancelled: [],
        });
        const item = await db.getRepository(OrderItem).findOneByOrFail({ id });
        expect(item).toMatchObject({
          status: OrderItemStatus.CANCELLED,
          cancellationReason: 'Error de pedido',
          cancelledByUserId: userIds.get(role),
          cancelledAt: expect.any(Date),
        });
        expect(
          await db
            .getRepository(OrderItem)
            .findOneByOrFail({ id: created.body.items[1].id }),
        ).toMatchObject({ status: OrderItemStatus.PENDING, cancelledAt: null });
        const detail = await request(app.getHttpServer())
          .get(`${base}/orders/${created.body.id}`)
          .set('Authorization', auth())
          .expect(200);
        expect(detail.body.items).toContainEqual(
          expect.objectContaining({ id, status: 'CANCELLED' }),
        );
      },
    );

    it('anula solo pendientes de un pedido mixto e informa estados sin tocar otros pedidos', async () => {
      const created = await create(4);
      const other = await create();
      const [pending, preparing, ready, delivered] = created.body.items;
      await db
        .getRepository(OrderItem)
        .update(preparing.id, { status: OrderItemStatus.IN_PREPARATION });
      await db
        .getRepository(OrderItem)
        .update(ready.id, { status: OrderItemStatus.READY });
      await db.getRepository(OrderItem).update(delivered.id, {
        status: OrderItemStatus.DELIVERED,
        deliveredAt: new Date(),
      });
      const result = await request(app.getHttpServer())
        .post(`${base}/orders/${created.body.id}/cancellations`)
        .set('Authorization', auth())
        .send({ reason: 'Duplicado' })
        .expect(200);
      expect(result.body.cancelledItemIds).toEqual([pending.id]);
      expect(result.body.notCancelled).toEqual(
        expect.arrayContaining([
          { id: preparing.id, status: 'IN_PREPARATION' },
          { id: ready.id, status: 'READY' },
          { id: delivered.id, status: 'DELIVERED' },
        ]),
      );
      expect(result.body.notCancelled).toHaveLength(3);
      expect(
        await db
          .getRepository(OrderItem)
          .findOneByOrFail({ id: other.body.items[0].id }),
      ).toMatchObject({ status: OrderItemStatus.PENDING, cancelledAt: null });
      for (const id of [preparing.id, ready.id, delivered.id]) {
        expect(
          await db.getRepository(OrderItem).findOneByOrFail({ id }),
        ).toMatchObject({
          cancellationReason: null,
          cancelledAt: null,
          cancelledByUserId: null,
        });
      }
    });

    it.each([
      OrderItemStatus.IN_PREPARATION,
      OrderItemStatus.READY,
      OrderItemStatus.DELIVERED,
      OrderItemStatus.CANCELLED,
    ])(
      'rechaza anular una unidad %s sin cambiar su auditoría',
      async (status) => {
        const created = await create();
        const id = created.body.items[0].id;
        const audit =
          status === OrderItemStatus.CANCELLED
            ? {
                cancellationReason: 'Anterior',
                cancelledAt: new Date('2026-11-30T12:00:00Z'),
                cancelledByUserId: userIds.get(UserRole.MOZO),
              }
            : {};
        await db.getRepository(OrderItem).update(id, {
          status,
          deliveredAt: status === OrderItemStatus.DELIVERED ? new Date() : null,
          ...audit,
        });
        const before = await db
          .getRepository(OrderItem)
          .findOneByOrFail({ id });
        await request(app.getHttpServer())
          .post(`${base}/orders/${created.body.id}/cancellations`)
          .set('Authorization', auth())
          .send({ reason: 'Nuevo', itemIds: [id] })
          .expect(409);
        expect(
          await db.getRepository(OrderItem).findOneByOrFail({ id }),
        ).toEqual(before);
      },
    );

    it('serializa preparación y anulación concurrentes y confirma una sola transición', async () => {
      const created = await create();
      const id = created.body.items[0].id;
      const [cancellation, preparation] = await Promise.all([
        request(app.getHttpServer())
          .post(`${base}/orders/${created.body.id}/cancellations`)
          .set('Authorization', auth(UserRole.MOZO))
          .send({ reason: 'Duplicado', itemIds: [id] }),
        request(app.getHttpServer())
          .patch(`${base}/kitchen/items/${id}/status`)
          .set('Authorization', auth(UserRole.COCINA))
          .send({ status: 'IN_PREPARATION' }),
      ]);
      const item = await db.getRepository(OrderItem).findOneByOrFail({ id });
      if (cancellation.status === 200) {
        expect(preparation.status).toBe(409);
        expect(item).toMatchObject({
          status: OrderItemStatus.CANCELLED,
          cancellationReason: 'Duplicado',
          cancelledByUserId: userIds.get(UserRole.MOZO),
          cancelledAt: expect.any(Date),
        });
      } else {
        expect(cancellation.status).toBe(409);
        expect(preparation.status).toBe(200);
        expect(item).toMatchObject({
          status: OrderItemStatus.IN_PREPARATION,
          cancellationReason: null,
          cancelledAt: null,
          cancelledByUserId: null,
        });
      }
    });
  });
});
