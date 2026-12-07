import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';

import { catchError, map, Observable, of, tap } from 'rxjs';

import { ActorRef, Identity } from '@chatjar/infra';

const IDENTITY_URL = '/api/identity';

@Injectable({ providedIn: 'root' })
export class IdentityService {
  private readonly http = inject(HttpClient);

  private readonly _actor = signal<ActorRef | null>(null);

  readonly actor = this._actor.asReadonly();

  load(): Observable<ActorRef | null> {
    return this.http.get<Identity>(IDENTITY_URL).pipe(
      map(({ actor }) => actor),
      catchError(() => of(null)),
      tap((actor) => this._actor.set(actor)),
    );
  }

  joinAsGuest(): Observable<ActorRef | null> {
    return this.http.post<Identity>(`${IDENTITY_URL}/guest`, null).pipe(
      map(({ actor }) => actor),
      tap((actor) => this._actor.set(actor)),
    );
  }

  setActor(actor: ActorRef | null): void {
    this._actor.set(actor);
  }

  leave(): Observable<void> {
    return this.http
      .delete<void>(IDENTITY_URL)
      .pipe(tap(() => this._actor.set(null)));
  }
}
