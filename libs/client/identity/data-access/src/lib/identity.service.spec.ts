import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { EMPTY, catchError } from 'rxjs';

import { ActorRef } from '@chatjar/infra';

import { IdentityService } from './identity.service';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const CREDENTIALS = { username: 'nino', password: 'correct horse' };

const setup = () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });

  return {
    service: TestBed.inject(IdentityService),
    http: TestBed.inject(HttpTestingController),
  };
};

describe('IdentityService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  it('loads the current identity', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/api/identity').flush({ actor: GUEST, needsSetup: false });

    expect(service.actor()).toEqual(GUEST);
    expect(service.needsSetup()).toBe(false);
  });

  it('waits for a server that restarts', () => {
    vi.useFakeTimers();
    const { service, http } = setup();

    service.load().subscribe();
    http
      .expectOne('/api/identity')
      .flush(null, { status: 502, statusText: 'Bad Gateway' });
    vi.advanceTimersByTime(2000);
    http.expectOne('/api/identity').flush({ actor: GUEST });

    expect(service.actor()).toEqual(GUEST);
  });

  it('starts without an identity when the server stays unreachable', () => {
    vi.useFakeTimers();
    const { service, http } = setup();
    const loaded = vi.fn();

    service.load().subscribe(loaded);

    for (let attempt = 1; attempt <= 6; attempt++) {
      expect(loaded).not.toHaveBeenCalled();
      http.expectOne('/api/identity').error(new ProgressEvent('error'));
      vi.advanceTimersByTime(attempt * 2000);
    }

    expect(loaded).toHaveBeenCalledTimes(1);
    expect(service.actor()).toBeNull();
  });

  it('remembers that guests are turned off after signing out', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http
      .expectOne('/api/identity')
      .flush({ actor: GUEST, needsSetup: false, allowsGuests: false });
    service.leave().subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/identity' }).flush(null);

    expect(service.actor()).toBeNull();
    expect(service.allowsGuests()).toBe(false);
  });

  it('joins as a guest and leaves again', () => {
    const { service, http } = setup();

    service.joinAsGuest().subscribe();
    http
      .expectOne({ method: 'POST', url: '/api/identity/guest' })
      .flush({ actor: GUEST, needsSetup: false });

    expect(service.actor()).toEqual(GUEST);

    service.leave().subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/identity' }).flush(null);

    expect(service.actor()).toBeNull();
  });

  it.each([
    ['signUp', 'sign-up'],
    ['signIn', 'sign-in'],
    ['setUp', 'setup'],
  ] as const)('applies the identity returned by %s', (method, path) => {
    const { service, http } = setup();

    service[method](CREDENTIALS).subscribe();
    const request = http.expectOne(`/api/identity/${path}`);
    request.flush({ actor: null, needsSetup: true });

    expect(request.request.body).toEqual(CREDENTIALS);
    expect(service.needsSetup()).toBe(true);
  });

  it('stays an admin only while the actor is the same', () => {
    const { service, http } = setup();
    const admin: ActorRef = { kind: 'user', id: '2', name: 'kosta' };

    service.signIn(CREDENTIALS).subscribe();
    http
      .expectOne('/api/identity/sign-in')
      .flush({ actor: admin, needsSetup: false, isAdmin: true });
    service.setActor(admin);

    expect(service.isAdmin()).toBe(true);

    service.setActor(GUEST);

    expect(service.isAdmin()).toBe(false);
  });

  it('signs in with a reset link', () => {
    const { service, http } = setup();
    const reset = { token: 'token', password: 'new horse' };

    service.resetPassword(reset).subscribe();
    const request = http.expectOne('/api/identity/reset-password');
    request.flush({ actor: GUEST, needsSetup: false, isAdmin: false });

    expect(request.request.body).toEqual(reset);
    expect(service.actor()).toEqual(GUEST);
  });

  it('replaces the actor when the server reports another one', () => {
    const { service } = setup();

    service.setActor(GUEST);

    expect(service.actor()).toEqual(GUEST);
  });

  it('keeps the actor when leaving fails', () => {
    const { service, http } = setup();

    service.setActor(GUEST);
    service
      .leave()
      .pipe(catchError(() => EMPTY))
      .subscribe();
    http.expectOne('/api/identity').error(new ProgressEvent('error'));

    expect(service.actor()).toEqual(GUEST);
  });
});
