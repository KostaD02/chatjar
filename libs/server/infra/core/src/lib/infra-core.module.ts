import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';

import { EncryptionService } from './encryption.service';
import { validateEnv } from './env-variables';
import { EnvironmentService } from './environment.service';
import { ExceptionService } from './exception.service';
import { HttpExceptionsFilter } from './http-exceptions.filter';
import { SameOriginGuard } from './same-origin.guard';
import { createValidationPipe } from './validation.pipe';

@Global()
@Module({
  imports: [ConfigModule.forRoot({ validate: validateEnv })],
  providers: [
    EncryptionService,
    EnvironmentService,
    ExceptionService,
    { provide: APP_FILTER, useClass: HttpExceptionsFilter },
    { provide: APP_GUARD, useClass: SameOriginGuard },
    {
      provide: APP_PIPE,
      useFactory: createValidationPipe,
      inject: [ExceptionService],
    },
  ],
  exports: [EncryptionService, EnvironmentService, ExceptionService],
})
export class InfraCoreModule {}
