import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';

import { catchError, Observable, of, tap } from 'rxjs';

import {
  ActorRef,
  Credentials,
  Identity,
  PasswordChange,
} from '@chatjar/infra';

const IDENTITY_URL = '/api/identity';
const NO_IDENTITY: Identity = { actor: null, needsSetup: false };

@Injectable({ providedIn: 'root' })
export class IdentityService {
  private readonly http = inject(HttpClient);

  private readonly identity = signal(NO_IDENTITY);

  readonly actor = computed(() => this.identity().actor);
  readonly needsSetup = computed(() => this.identity().needsSetup);

  load(): Observable<Identity> {
    return this.apply(
      this.http
        .get<Identity>(IDENTITY_URL)
        .pipe(catchError(() => of(NO_IDENTITY))),
    );
  }

  joinAsGuest(): Observable<Identity> {
    return this.apply(this.http.post<Identity>(`${IDENTITY_URL}/guest`, null));
  }

  signUp(credentials: Credentials): Observable<Identity> {
    return this.apply(
      this.http.post<Identity>(`${IDENTITY_URL}/sign-up`, credentials),
    );
  }

  signIn(credentials: Credentials): Observable<Identity> {
    return this.apply(
      this.http.post<Identity>(`${IDENTITY_URL}/sign-in`, credentials),
    );
  }

  setUp(credentials: Credentials): Observable<Identity> {
    return this.apply(
      this.http.post<Identity>(`${IDENTITY_URL}/setup`, credentials),
    );
  }

  changePassword(change: PasswordChange): Observable<void> {
    return this.http.put<void>(`${IDENTITY_URL}/password`, change);
  }

  setActor(actor: ActorRef): void {
    this.identity.set({ actor, needsSetup: false });
  }

  leave(): Observable<void> {
    return this.http
      .delete<void>(IDENTITY_URL)
      .pipe(tap(() => this.identity.set(NO_IDENTITY)));
  }

  private apply(response: Observable<Identity>): Observable<Identity> {
    return response.pipe(tap((identity) => this.identity.set(identity)));
  }
}
