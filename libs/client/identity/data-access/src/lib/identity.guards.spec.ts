import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  RouterStateSnapshot,
} from '@angular/router';

import { ActorRef } from '@chatjar/infra';

import { actorGuard, visitorGuard } from './identity.guards';
import { IdentityService } from './identity.service';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };

const runGuard = (guard: CanActivateFn, actor: ActorRef | null) => {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: IdentityService, useValue: { actor: signal(actor) } },
    ],
  });

  const result = TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );

  return result === true || String(result);
};

describe('actorGuard', () => {
  it('lets an actor through', () => {
    expect(runGuard(actorGuard, GUEST)).toBe(true);
  });

  it('sends a visitor to the welcome page', () => {
    expect(runGuard(actorGuard, null)).toBe('/');
  });
});

describe('visitorGuard', () => {
  it('lets a visitor through', () => {
    expect(runGuard(visitorGuard, null)).toBe(true);
  });

  it('sends an actor to the chat', () => {
    expect(runGuard(visitorGuard, GUEST)).toBe('/chat');
  });
});
