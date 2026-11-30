import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AddOrderItemCancellationAudit1796000000000 } from '../src/database/migrations/1796000000000-AddOrderItemCancellationAudit.js';

describe('migración de auditoría de anulación', () => {
  let admin: DataSource;
  let db: DataSource;
  let created = false;
  const database = `cancellation_migration_${randomUUID().replaceAll('-', '')}`;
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
  it('preserva filas históricas, guarda auditoría, exige usuario válido y revierte columnas', async () => {
    const itemId = randomUUID();
    const userId = randomUUID();
    await db.query('CREATE TABLE users (id uuid PRIMARY KEY)');
    await db.query('CREATE TABLE order_items (id uuid PRIMARY KEY, status text NOT NULL)');
    await db.query('INSERT INTO order_items (id, status) VALUES ($1, $2)', [itemId, 'PENDING']);
    const runner = db.createQueryRunner();
    const migration = new AddOrderItemCancellationAudit1796000000000();
    try {
      await migration.up(runner);
      expect(await db.query('SELECT * FROM order_items')).toEqual([{ id: itemId, status: 'PENDING', cancellation_reason: null, cancelled_at: null, cancelled_by_user_id: null }]);
      await expect(db.query('UPDATE order_items SET cancelled_by_user_id = $1 WHERE id = $2', [userId, itemId])).rejects.toMatchObject({ code: '23503' });
      await db.query('INSERT INTO users (id) VALUES ($1)', [userId]);
      const cancelledAt = new Date('2026-11-30T12:00:00Z');
      await db.query('UPDATE order_items SET status = $1, cancellation_reason = $2, cancelled_at = $3, cancelled_by_user_id = $4 WHERE id = $5', ['CANCELLED', 'Duplicado', cancelledAt, userId, itemId]);
      expect(await db.query('SELECT * FROM order_items')).toEqual([{ id: itemId, status: 'CANCELLED', cancellation_reason: 'Duplicado', cancelled_at: cancelledAt, cancelled_by_user_id: userId }]);
      await expect(db.query('DELETE FROM users WHERE id = $1', [userId])).rejects.toMatchObject({ code: '23503' });
      await migration.down(runner);
      expect(await db.query('SELECT * FROM order_items')).toEqual([{ id: itemId, status: 'CANCELLED' }]);
      await expect(db.query('DELETE FROM users WHERE id = $1', [userId])).resolves.toBeDefined();
    } finally {
      await runner.release();
    }
  });
});
