import { HttpStatus } from '@nestjs/common';

import { ExceptionStatusKey, ExceptionStatusKeys } from '@chatjar/infra';

export const EXCEPTION_STATUS_CODES: Record<ExceptionStatusKey, HttpStatus> = {
  [ExceptionStatusKeys.BadRequest]: HttpStatus.BAD_REQUEST,
  [ExceptionStatusKeys.Unauthorized]: HttpStatus.UNAUTHORIZED,
  [ExceptionStatusKeys.Forbidden]: HttpStatus.FORBIDDEN,
  [ExceptionStatusKeys.NotFound]: HttpStatus.NOT_FOUND,
  [ExceptionStatusKeys.Conflict]: HttpStatus.CONFLICT,
  [ExceptionStatusKeys.PayloadTooLarge]: HttpStatus.PAYLOAD_TOO_LARGE,
  [ExceptionStatusKeys.UnsupportedMediaType]: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  [ExceptionStatusKeys.TooManyRequests]: HttpStatus.TOO_MANY_REQUESTS,
  [ExceptionStatusKeys.InternalServerError]: HttpStatus.INTERNAL_SERVER_ERROR,
  [ExceptionStatusKeys.ServiceUnavailable]: HttpStatus.SERVICE_UNAVAILABLE,
};

export function getExceptionStatusKey(statusCode: number): ExceptionStatusKey {
  const match = Object.values(ExceptionStatusKeys).find(
    (key) => EXCEPTION_STATUS_CODES[key] === statusCode,
  );

  if (match) {
    return match;
  }

  return statusCode >= HttpStatus.INTERNAL_SERVER_ERROR
    ? ExceptionStatusKeys.InternalServerError
    : ExceptionStatusKeys.BadRequest;
}
