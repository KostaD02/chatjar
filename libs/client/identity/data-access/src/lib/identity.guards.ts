import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { IdentityService } from './identity.service';

export const actorGuard: CanActivateFn = () =>
  !!inject(IdentityService).actor() || inject(Router).createUrlTree(['/']);

export const visitorGuard: CanActivateFn = () =>
  !inject(IdentityService).actor() || inject(Router).createUrlTree(['/chat']);
