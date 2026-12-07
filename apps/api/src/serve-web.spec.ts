import type { INestApplication } from '@nestjs/common';
import express from 'express';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureWeb } from './serve-web.js';

describe('Web servida desde la API', () => {
  let directory: string;
  const app = express();

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'restaurante-web-'));
    await writeFile(join(directory, 'index.html'), '<html>Restaurante</html>');
    await writeFile(join(directory, 'main.js'), 'console.log("web");');
    configureWeb(app as unknown as INestApplication, directory);
    app.get('/api/v1/example', (_req, res) => res.json({ ok: true }));
    app.get('/docs', (_req, res) => res.send('Swagger'));
    app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('sirve el índice y los archivos compilados', async () => {
    await request(app)
      .get('/')
      .expect(200)
      .expect(/Restaurante/);
    await request(app)
      .get('/main.js')
      .expect(200)
      .expect('console.log("web");');
  });

  it('permite abrir directamente y recargar una ruta Angular', async () => {
    await request(app)
      .get('/admin/productos?pagina=2')
      .accept('html')
      .expect(200)
      .expect(/Restaurante/);
    await request(app).head('/admin/productos').accept('html').expect(200);
  });

  it('mantiene accesibles los controladores y Swagger', async () => {
    await request(app)
      .get('/api/v1/example')
      .accept('html')
      .expect(200, { ok: true });
    await request(app).get('/docs').accept('html').expect(200, 'Swagger');
  });

  it.each([
    '/api',
    '/api/v1/missing',
    '/docs/missing',
    '/docs-json',
    '/uploads/missing.png',
  ])('no devuelve Angular para %s', async (path) => {
    await request(app).get(path).accept('html').expect(404);
  });

  it('no oculta archivos ausentes ni peticiones que no son navegación HTML', async () => {
    await request(app).get('/missing.js').accept('html').expect(404);
    await request(app).get('/admin/productos').accept('json').expect(404);
    await request(app).post('/admin/productos').accept('html').expect(404);
  });
});
