import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AddTableSessionResponsibleName1795900000000 } from '../src/database/migrations/1795900000000-AddTableSessionResponsibleName.js';

describe('migración de responsable en atención', () => {
  let admin: DataSource;
  let db: DataSource;
  let created = false;
  const database = `migration_e2e_${randomUUID().replaceAll('-', '')}`;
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

  it('agrega la columna ausente sin perder registros y conserva datos si ya existe', async () => {
    await db.query('CREATE TABLE table_sessions (id integer PRIMARY KEY)');
    await db.query('INSERT INTO table_sessions (id) VALUES (1)');
    const runner = db.createQueryRunner();
    const migration = new AddTableSessionResponsibleName1795900000000();
    try {
      await migration.up(runner);
      expect(await db.query('SELECT id, responsible_name FROM table_sessions')).toEqual([
        { id: 1, responsible_name: null },
      ]);
      await db.query("UPDATE table_sessions SET responsible_name = 'Ana' WHERE id = 1");
      await migration.up(runner);
      await migration.down(runner);
      expect(await db.query('SELECT id, responsible_name FROM table_sessions')).toEqual([
        { id: 1, responsible_name: 'Ana' },
      ]);
    } finally {
      await runner.release();
    }
  });
});
