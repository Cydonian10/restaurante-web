import { AppDataSource } from './data-source.js';
import { bootstrapAdmin } from './bootstrap-admin.js';

async function bootstrap() {
  await AppDataSource.initialize();
  const lock = AppDataSource.createQueryRunner();
  try {
    await lock.connect();
    // TypeORM no serializa migraciones entre procesos; el bloqueo permanece
    // activo durante toda la preparación de la base.
    await lock.query('SELECT pg_advisory_lock($1, $2)', [2026, 1601]);
    try {
      await AppDataSource.runMigrations();
      const result = await bootstrapAdmin(AppDataSource);
      console.log(
        result === 'created'
          ? 'Administrador inicial creado.'
          : 'Ya existe un administrador activo.',
      );
    } finally {
      await lock.query('SELECT pg_advisory_unlock($1, $2)', [2026, 1601]);
    }
  } finally {
    await lock.release();
    await AppDataSource.destroy();
  }
}

try {
  await bootstrap();
} catch (error) {
  console.error('No se pudo preparar la base de datos:', error);
  process.exitCode = 1;
}
