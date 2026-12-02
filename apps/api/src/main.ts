import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { resolve } from 'node:path';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { AppModule } from './app.module';
import type { Env } from './config/env';

const API_PREFIX = 'api/v1';

/** socket.io with the same CORS rule as HTTP: only the web app, with cookies. */
class LiveIoAdapter extends IoAdapter {
  constructor(
    app: NestExpressApplication,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, { ...options, cors: { origin: this.origin, credentials: true } } as ServerOptions);
  }
}

// Built-in validation messages (e.g. inside Design JSON) in Indonesian.
z.config(z.locales.id());

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.use(cookieParser());
  // Design JSON can be up to MAX_DESIGN_BYTES (1 MB); leave room for the request envelope.
  app.useBodyParser('json', { limit: '2mb' });
  app.enableCors({ origin: config.get('WEB_ORIGIN', { infer: true }), credentials: true });
  app.useWebSocketAdapter(new LiveIoAdapter(app, config.get('WEB_ORIGIN', { infer: true })));
  if (config.get('STORAGE_DRIVER', { infer: true }) === 'local') {
    // Uploaded files in development (production serves them from R2/CDN). CORS above also applies,
    // so the editor canvas can draw them. Keys are unique per upload, so cache forever.
    app.useStaticAssets(resolve(config.get('STORAGE_LOCAL_DIR', { infer: true })), {
      prefix: '/files/',
      index: false,
      dotfiles: 'deny',
      maxAge: '365d',
      immutable: true,
    });
  }
  app.enableShutdownHooks();

  const port = config.get('API_PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API ready at http://localhost:${port}/${API_PREFIX}`, 'Bootstrap');
}

void bootstrap();
