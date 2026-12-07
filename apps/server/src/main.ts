import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { EnvironmentService } from '@chatjar/server/infra/core';

import { AppModule } from './app/app.module';

const GLOBAL_PREFIX = 'api';

async function emitNxReadySignal(server: unknown): Promise<void> {
  // * new Function stops webpack from bundling this dev-only import
  const load = new Function('path', 'return import(path)') as (
    path: string,
  ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
  const { emitReadySignal } = await load('@nx/js/ready-signal');

  emitReadySignal(server);
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const port = app.get(EnvironmentService).get('PORT');

  app.set('trust proxy', 1);
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.enableShutdownHooks();
  await app.listen(port);

  if (process.env['NX_READY_SIGNAL_SOCKET']) {
    await emitNxReadySignal(app.getHttpServer());
  }

  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${GLOBAL_PREFIX}`,
    bootstrap.name,
  );
}

bootstrap();
