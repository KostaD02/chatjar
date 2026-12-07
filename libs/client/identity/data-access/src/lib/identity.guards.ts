import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { IdentityService } from './identity.service';

const allowIf =
  (
    canEnter: (identity: IdentityService) => boolean,
    redirectTo = '/',
  ): CanActivateFn =>
  () =>
    canEnter(inject(IdentityService)) ||
    inject(Router).createUrlTree([redirectTo]);

export const actorGuard = allowIf(({ actor }) => !!actor());

export const userGuard = allowIf(({ actor }) => actor()?.kind === 'user');

export const adminGuard = allowIf(({ isAdmin }) => isAdmin());

export const setupGuard = allowIf(({ needsSetup }) => needsSetup());

export const noSetupGuard = allowIf(
  ({ needsSetup }) => !needsSetup(),
  '/setup',
);

export const visitorGuard = allowIf(({ actor }) => !actor(), '/chat');

export const signedOutGuard = allowIf(
  ({ actor }) => actor()?.kind !== 'user',
  '/chat',
);
