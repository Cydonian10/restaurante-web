import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { CreateCustomerPayments1796100000000 } from '../src/database/migrations/1796100000000-CreateCustomerPayments.js';

describe('migración de pagos por cliente', () => {
  let admin: DataSource;
  let db: DataSource;
  let created = false;
  const database = `customer_payment_migration_${randomUUID().replaceAll('-', '')}`;
  const connection = {
    type: 'postgres' as const,
    host: process.env.TEST_DB_HOST ?? 'localhost',
    port: Number(process.env.TEST_DB_PORT ?? 5432),
    username: process.env.TEST_DB_USERNAME ?? 'restaurante',
    password: process.env.TEST_DB_PASSWORD ?? 'restaurante',
  };

  beforeAll(async () => {
    admin = await new DataSource({ ...connection, database: 'postgres' }).initialize();
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    db = await new DataSource({ ...connection, database }).initialize();
  }, 30000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
    if (admin?.isInitialized) {
      if (created) await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
      await admin.destroy();
    }
  });

  it('crea el pago único por cliente con importe positivo y referencia restringida', async () => {
    await db.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await db.query('CREATE TABLE table_session_customers (id uuid PRIMARY KEY)');
    const customerId = randomUUID();
    await db.query('INSERT INTO table_session_customers (id) VALUES ($1)', [customerId]);
    const migration = new CreateCustomerPayments1796100000000();
    const runner = db.createQueryRunner();
    try {
      await migration.up(runner);
      const paymentId = randomUUID();
      await db.query(
        `INSERT INTO payments (id, table_session_customer_id, amount, method, paid_at)
         VALUES ($1, $2, $3, $4, now())`,
        [paymentId, customerId, '12.50', 'YAPE'],
      );
      await expect(db.query(
        `INSERT INTO payments (id, table_session_customer_id, amount, method, paid_at)
         VALUES ($1, $2, $3, $4, now())`,
        [randomUUID(), customerId, '12.50', 'CASH'],
      )).rejects.toMatchObject({ code: '23505' });
      await expect(db.query(
        `INSERT INTO payments (id, table_session_customer_id, amount, method, paid_at)
         VALUES ($1, $2, $3, $4, now())`,
        [randomUUID(), randomUUID(), '0.00', 'CASH'],
      )).rejects.toMatchObject({ code: '23514' });
      await expect(db.query('DELETE FROM table_session_customers WHERE id = $1', [customerId]))
        .rejects.toMatchObject({ code: '23503' });
      expect(await db.query('SELECT id, amount, method FROM payments')).toEqual([
        { id: paymentId, amount: '12.50', method: 'YAPE' },
      ]);
      await migration.down(runner);
      expect(await db.query("SELECT to_regclass('payments') AS table_name")).toEqual([
        { table_name: null },
      ]);
    } finally {
      await runner.release();
    }
  });
});
