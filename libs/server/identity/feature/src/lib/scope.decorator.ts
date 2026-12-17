import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiForbiddenResponse,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApiScope } from '@chatjar/infra';

import { ErrorSchema, PUBLIC_API_EXTENSION } from '@chatjar/server/infra/core';

export const SCOPE_KEY = 'api-scope';

// * Bots can't call a route without this, and the API docs leave it out
export const Scope = (scope: ApiScope) =>
  applyDecorators(
    SetMetadata(SCOPE_KEY, scope),
    ApiBearerAuth(),
    ApiExtension(PUBLIC_API_EXTENSION, scope),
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
