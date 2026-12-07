import { HttpException, Injectable } from '@nestjs/common';

import {
  ErrorKey,
  ExceptionStatusKey,
  HttpExceptionBody,
} from '@chatjar/infra';

import { EXCEPTION_STATUS_CODES } from './exception-status';

@Injectable()
export class ExceptionService {
  throw(
    error: ExceptionStatusKey,
    message: string,
    errorKeys: ErrorKey[],
  ): never {
    const statusCode = EXCEPTION_STATUS_CODES[error];
    const body: HttpExceptionBody = { statusCode, error, errorKeys, message };

    throw new HttpException(body, statusCode);
  }
}
