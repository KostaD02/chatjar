import { SetMetadata } from '@nestjs/common';

import { ApiScope } from '@chatjar/infra';

export const SCOPE_KEY = 'api-scope';

// * Bots can't call a route without this
export const Scope = (scope: ApiScope) => SetMetadata(SCOPE_KEY, scope);
