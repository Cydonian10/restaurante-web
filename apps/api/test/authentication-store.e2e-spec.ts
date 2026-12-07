import { randomUUID } from 'node:crypto';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource } from 'typeorm';
import { AuthenticationStore } from '../src/auth/services/authentication.store.js';
import { CreateAuthenticationStores1796200000000 } from '../src/database/migrations/1796200000000-CreateAuthenticationStores.js';

describe('almacenamiento PostgreSQL de autenticación', () => {
  let admin: DataSource;
  let db: DataSource;
  let created = false;
  const database = `auth_e2e_${randomUUID().replaceAll('-', '')}`;
  const connection = {
    type: 'postgres' as const,
    host: process.env.TEST_DB_HOST ?? 'localhost',
    port: Number(process.env.TEST_DB_PORT ?? 5432),
    username: process.env.TEST_DB_USERNAME ?? 'restaurante',
    password: process.env.TEST_DB_PASSWORD ?? 'restaurante',
  };

  beforeAll(async () => {
    admin = await new DataSource({
      ...connection,
      database: 'postgres',
    }).initialize();
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    db = await new DataSource({ ...connection, database }).initialize();
    const runner = db.createQueryRunner();
    try {
      await new CreateAuthenticationStores1796200000000().up(runner);
    } finally {
      await runner.release();
    }
  }, 30000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
    if (admin?.isInitialized) {
      if (created)
        await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
      await admin.destroy();
    }
  });

  const cases = authenticationStoreContract(
    () => {
      const store = new AuthenticationStore(db, new AuthenticationStorage());
      return { sessions: store, emailTokens: store };
    },
    { contracts: ['sessions', 'emailTokens'], concurrent: true },
  );

  for (const testCase of cases) {
    it(testCase.name, () => testCase.run());
  }
});
