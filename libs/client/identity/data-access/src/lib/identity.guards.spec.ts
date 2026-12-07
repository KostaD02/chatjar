import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  RouterStateSnapshot,
} from '@angular/router';

import { Identity } from '@chatjar/infra';

import {
  actorGuard,
  noSetupGuard,
  setupGuard,
  signedOutGuard,
  userGuard,
  visitorGuard,
} from './identity.guards';
import { IdentityService } from './identity.service';

const IDENTITIES: Record<string, Identity> = {
  visitor: { actor: null, needsSetup: false },
  guest: {
    actor: { kind: 'guest', id: '1', name: 'quiet-otter-4821' },
    needsSetup: false,
  },
  user: { actor: { kind: 'user', id: '2', name: 'nino' }, needsSetup: false },
  setup: { actor: null, needsSetup: true },
};

const runGuard = (guard: CanActivateFn, name: string) => {
  const { actor, needsSetup } = IDENTITIES[name];

  TestBed.resetTestingModule().configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: IdentityService,
        useValue: { actor: signal(actor), needsSetup: signal(needsSetup) },
      },
    ],
  });

  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );

  return result === true || String(result);
};

describe('identity guards', () => {
  it.each<[string, CanActivateFn, string[], string]>([
    ['actorGuard', actorGuard, ['guest', 'user'], '/'],
    ['userGuard', userGuard, ['user'], '/'],
    ['setupGuard', setupGuard, ['setup'], '/'],
    ['noSetupGuard', noSetupGuard, ['visitor', 'guest', 'user'], '/setup'],
    ['visitorGuard', visitorGuard, ['visitor', 'setup'], '/chat'],
    ['signedOutGuard', signedOutGuard, ['visitor', 'guest', 'setup'], '/chat'],
  ])('%s lets the right people in', (_, guard, allowed, redirect) => {
    Object.keys(IDENTITIES).forEach((name) =>
      expect([name, runGuard(guard, name)]).toEqual([
        name,
        allowed.includes(name) || redirect,
      ]),
    );
  });
});
