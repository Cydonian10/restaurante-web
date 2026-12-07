import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { static as serveStatic } from 'express';
import { resolve } from 'node:path';
import { WsAdapter } from '@nestjs/platform-ws';
import { configureWeb } from './serve-web.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useWebSocketAdapter(new WsAdapter(app));
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  const settings = app.get(ConfigService);
  app.use(
    '/uploads/products',
    serveStatic(
      resolve(settings.get<string>('IMAGE_LOCAL_DIR') ?? './uploads/products'),
      { fallthrough: false, index: false },
    ),
  );

  const origins = (settings.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  app.enableCors({ origin: origins, credentials: true });

  configureWeb(
    app,
    resolve(
      process.env.WEB_DIST_DIR ??
        resolve(import.meta.dirname, '../../web/dist/web/browser'),
    ),
  );

  app.useGlobalPipes(new StandardSchemaValidationPipe());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('API Restaurante')
    .setDescription('API de autenticación y gestión del restaurante')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, swaggerConfig),
    {
      swaggerOptions: { persistAuthorization: true, docExpansion: 'none' },
    },
  );

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
