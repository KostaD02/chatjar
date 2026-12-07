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
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads the current actor', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/api/identity').flush({ actor: GUEST });

    expect(service.actor()).toEqual(GUEST);
  });

  it('starts without an actor when the server is unreachable', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/api/identity').error(new ProgressEvent('error'));

    expect(service.actor()).toBeNull();
  });

  it('joins as a guest and leaves again', () => {
    const { service, http } = setup();

    service.joinAsGuest().subscribe();
    http
      .expectOne({ method: 'POST', url: '/api/identity/guest' })
      .flush({ actor: GUEST });

    expect(service.actor()).toEqual(GUEST);

    service.leave().subscribe();
    http.expectOne({ method: 'DELETE', url: '/api/identity' }).flush(null);

    expect(service.actor()).toBeNull();
  });

  it('replaces the actor when the server reports another one', () => {
    const { service } = setup();

    service.setActor(GUEST);

    expect(service.actor()).toEqual(GUEST);
  });

  it('keeps the actor when leaving fails', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/api/identity').flush({ actor: GUEST });
    service
      .leave()
      .pipe(catchError(() => EMPTY))
      .subscribe();
    http.expectOne('/api/identity').error(new ProgressEvent('error'));

    expect(service.actor()).toEqual(GUEST);
  });
});
