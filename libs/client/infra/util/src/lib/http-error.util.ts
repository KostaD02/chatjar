import { HttpErrorResponse } from '@angular/common/http';

import {
  ErrorKey,
  ExceptionStatusKeys,
  HttpExceptionResponse,
} from '@chatjar/infra';

export const NETWORK_ERROR_KEY = 'errors.client.network';

export class KeyedError extends Error {
  constructor(readonly key: ErrorKey) {
    super(key);
  }
}

export function extractErrorKey(error: unknown): string {
  if (error instanceof KeyedError) {
    return error.key;
  }

  if (!(error instanceof HttpErrorResponse)) {
    return ExceptionStatusKeys.InternalServerError;
  }

  if (error.status === 0) {
    return NETWORK_ERROR_KEY;
  }

  const body = error.error as Partial<HttpExceptionResponse> | null;

  return body?.errorKeys?.[0] ?? ExceptionStatusKeys.InternalServerError;
}
