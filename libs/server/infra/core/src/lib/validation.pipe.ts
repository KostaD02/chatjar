import { ValidationError, ValidationPipe } from '@nestjs/common';

import {
  CommonExceptionKeys,
  ERROR_KEYS,
  ErrorKey,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from './exception.service';

interface InvalidField {
  path: string;
  keys: ErrorKey[];
}

function toErrorKey([constraint, message]: [string, string]): ErrorKey {
  if (constraint === 'whitelistValidation') {
    return CommonExceptionKeys.UnknownProperty;
  }

  return (
    ERROR_KEYS.find((key) => key === message) ??
    CommonExceptionKeys.InvalidValue
  );
}

function collectInvalidFields(
  errors: ValidationError[],
  parent = '',
): InvalidField[] {
  return errors.flatMap(({ property, constraints, children }) => {
    const path = parent ? `${parent}.${property}` : property;
    const nested = collectInvalidFields(children ?? [], path);

    return constraints
      ? [{ path, keys: Object.entries(constraints).map(toErrorKey) }, ...nested]
      : nested;
  });
}

export function createValidationPipe(
  exceptionService: ExceptionService,
): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) => {
      const fields = collectInvalidFields(errors);
      const errorKeys = [...new Set(fields.flatMap(({ keys }) => keys))];
      const paths = fields.map(({ path }) => path).join(', ');

      return exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        `Invalid fields: ${paths}`,
        errorKeys,
      );
    },
  });
}
