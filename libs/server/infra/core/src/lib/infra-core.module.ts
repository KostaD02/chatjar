import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';

import { ExceptionService } from './exception.service';
import { HttpExceptionsFilter } from './http-exceptions.filter';
import { createValidationPipe } from './validation.pipe';

@Global()
@Module({
  providers: [
    ExceptionService,
    { provide: APP_FILTER, useClass: HttpExceptionsFilter },
    {
      provide: APP_PIPE,
      useFactory: createValidationPipe,
      inject: [ExceptionService],
    },
  ],
  exports: [ExceptionService],
})
export class InfraCoreModule {}
