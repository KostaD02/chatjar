import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApiScope } from '@chatjar/infra';

import { ErrorSchema } from '@chatjar/server/infra/core';

export const SCOPE_KEY = 'api-scope';

export const Scope = (scope: ApiScope) =>
  applyDecorators(
    SetMetadata(SCOPE_KEY, scope),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({
      type: ErrorSchema,
      description: 'The key is wrong, or the bot or its owner is banned',
    }),
    ApiForbiddenResponse({
      type: ErrorSchema,
      description: `The key doesn't have the ${scope} scope, or the bot isn't allowed to do this right now`,
    }),
    ApiTooManyRequestsResponse({
      type: ErrorSchema,
      description: 'Too many requests, try again later',
    }),
  );
