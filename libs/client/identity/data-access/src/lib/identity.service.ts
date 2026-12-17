import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';

import {
  catchError,
  Observable,
  of,
  retry,
  tap,
  throwError,
  timer,
} from 'rxjs';

import {
  ActorRef,
  Credentials,
  Identity,
  PasswordChange,
  PasswordReset,
} from '@chatjar/infra';

const IDENTITY_URL = '/api/identity';
const RETRIES = 5;
const RETRY_STEP_MS = 2000;
const NO_IDENTITY: Identity = {
  actor: null,
  needsSetup: false,
  isAdmin: false,
  ban: null,
  allowsGuests: true,
};

@Injectable({ providedIn: 'root' })
export class IdentityService {
  private readonly http = inject(HttpClient);

  private readonly identity = signal(NO_IDENTITY);

  readonly actor = computed(() => this.identity().actor);
  readonly needsSetup = computed(() => this.identity().needsSetup);
  readonly isAdmin = computed(() => this.identity().isAdmin);
  readonly ban = computed(() => this.identity().ban);
  readonly allowsGuests = computed(() => this.identity().allowsGuests);

  // * Waits while the server restarts, or signed-in people would look signed out
  load(): Observable<Identity> {
    return this.apply(
      this.http.get<Identity>(IDENTITY_URL).pipe(
        retry({
          count: RETRIES,
          delay: (error, attempt) =>
            this.isUnreachable(error)
              ? timer(attempt * RETRY_STEP_MS)
              : throwError(() => error),
        }),
        catchError(() => of(NO_IDENTITY)),
      ),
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

  resetPassword(reset: PasswordReset): Observable<Identity> {
    return this.apply(
      this.http.post<Identity>(`${IDENTITY_URL}/reset-password`, reset),
    );
  }

  changePassword(change: PasswordChange): Observable<void> {
    return this.http.put<void>(`${IDENTITY_URL}/password`, change);
  }

  setActor(actor: ActorRef): void {
    this.identity.update((current) => ({
      ...current,
      actor,
      needsSetup: false,
      isAdmin: current.isAdmin && current.actor?.id === actor.id,
      ban: null,
    }));
  }

  leave(): Observable<void> {
    return this.http.delete<void>(IDENTITY_URL).pipe(
      tap(() =>
        this.identity.update(({ allowsGuests }) => ({
          ...NO_IDENTITY,
          allowsGuests,
        })),
      ),
    );
  }

  private isUnreachable(error: unknown): boolean {
    return (
      error instanceof HttpErrorResponse &&
      (error.status === 0 || error.status >= 500)
    );
  }

  private apply(response: Observable<Identity>): Observable<Identity> {
    return response.pipe(tap((identity) => this.identity.set(identity)));
  }
}
