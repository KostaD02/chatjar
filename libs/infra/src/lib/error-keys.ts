export const ExceptionStatusKeys = {
  BadRequest: 'errors.bad_request',
  Unauthorized: 'errors.unauthorized',
  Forbidden: 'errors.forbidden',
  NotFound: 'errors.not_found',
  Conflict: 'errors.conflict',
  PayloadTooLarge: 'errors.payload_too_large',
  UnsupportedMediaType: 'errors.unsupported_media_type',
  TooManyRequests: 'errors.too_many_requests',
  InternalServerError: 'errors.internal_server_error',
  ServiceUnavailable: 'errors.service_unavailable',
} as const;

export const CommonExceptionKeys = {
  EndpointNotFound: 'errors.common.endpoint_not_found',
  CrossOrigin: 'errors.common.cross_origin',
  InvalidJson: 'errors.common.invalid_json',
  InvalidValue: 'errors.common.invalid_value',
  UnknownProperty: 'errors.common.unknown_property',
} as const;

export const IdentityExceptionKeys = {
  TooManyGuests: 'errors.identity.too_many_guests',
} as const;

export type ExceptionStatusKey =
  (typeof ExceptionStatusKeys)[keyof typeof ExceptionStatusKeys];

export type CommonExceptionKey =
  (typeof CommonExceptionKeys)[keyof typeof CommonExceptionKeys];

export type IdentityExceptionKey =
  (typeof IdentityExceptionKeys)[keyof typeof IdentityExceptionKeys];

export type ErrorKey =
  | ExceptionStatusKey
  | CommonExceptionKey
  | IdentityExceptionKey;

export const ERROR_KEYS: readonly ErrorKey[] = [
  ...Object.values(ExceptionStatusKeys),
  ...Object.values(CommonExceptionKeys),
  ...Object.values(IdentityExceptionKeys),
];
