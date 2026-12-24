import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  asyncScheduler,
  catchError,
  EMPTY,
  filter,
  fromEvent,
  groupBy,
  mergeMap,
  Observable,
  retry,
  Subject,
  switchMap,
  tap,
  throttleTime,
  timer,
} from 'rxjs';

import { ActorRef, Channel, ReadPositions } from '@chatjar/infra';

import { LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

import { getRetryDelay } from './backoff';

const SAVE_INTERVAL_MS = 1000;
const SAVE_ATTEMPTS = 3;

type Position = Pick<Channel, 'id' | 'lastSeq'>;

// * Accounts keep them on the server, guests only in this browser
@Injectable({ providedIn: 'root' })
export class ReadPositionService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(LocalStorageService);
  private readonly window = inject(DOCUMENT).defaultView as Window;

  private readonly load$ = new Subject<boolean>();
  private readonly read$ = new Subject<Position>();
  // * Null until known, so nothing looks unread in the meantime
  private readonly positions = signal<ReadPositions | null>(null);

  private actorId: string | null = null;
  private isAccount = false;

  constructor() {
    this.load$
      .pipe(
        switchMap((isAccount) => (isAccount ? this.fetch() : EMPTY)),
        tap((saved) =>
          this.positions.update((positions) => this.merge(positions, saved)),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();

    this.read$
      .pipe(
        groupBy(({ id }) => id),
        // * A busy channel is saved at most once a second
        mergeMap((reads) =>
          reads.pipe(
            throttleTime(SAVE_INTERVAL_MS, asyncScheduler, {
              leading: true,
              trailing: true,
            }),
          ),
        ),
        mergeMap((position) => this.upload(position)),
        takeUntilDestroyed(),
      )
      .subscribe();

    // * Sent by the browser when another tab saves something
    fromEvent<StorageEvent>(this.window, 'storage')
      .pipe(
        filter(
          ({ key }) => key === StorageKeys.ReadPositions && !this.isAccount,
        ),
        tap(() => this.positions.set(this.load() ?? {})),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  sync(channels: readonly Channel[], { id, kind }: ActorRef): void {
    if (id !== this.actorId) {
      this.actorId = id;
      this.positions.set(null);
    }

    this.isAccount = kind === 'user';
    this.load$.next(this.isAccount);

    if (!this.isAccount) {
      this.syncStored(channels);
    }
  }

  // * Own messages are read, unless something before them isn't
  markSent(id: string, seq: number): void {
    if (this.isUnread({ id, lastSeq: seq - 1 })) {
      return;
    }

    // * The server counts them as read on its own
    if (this.isAccount) {
      this.apply(id, seq);
    } else {
      this.markRead({ id, lastSeq: seq });
    }
  }

  markRead({ id, lastSeq }: Position): void {
    if (!this.isUnread({ id, lastSeq })) {
      return;
    }

    if (this.isAccount) {
      this.apply(id, lastSeq);
      this.read$.next({ id, lastSeq });
    } else {
      // * Another tab may have read other channels in the meantime
      this.save({ ...this.positions(), ...this.load(), [id]: lastSeq });
    }
  }

  // * Also takes what was read on another device
  apply(id: string, seq: number): void {
    this.positions.update(
      (positions) => positions && this.merge(positions, { [id]: seq }),
    );
  }

  isUnread({ id, lastSeq }: Position): boolean {
    const positions = this.positions();

    return !!positions && lastSeq > (positions[id] ?? 0);
  }

  // * On the very first visit everything but DMs counts as read
  private syncStored(channels: readonly Channel[]): void {
    const stored = this.load();

    // * Someone else may use this browser in between, so nothing is dropped
    this.save({
      ...stored,
      ...Object.fromEntries(
        channels.map(({ id, type, lastSeq }) => [
          id,
          stored || type === 'dm' ? (stored?.[id] ?? 0) : lastSeq,
        ]),
      ),
    });
  }

  private fetch(): Observable<ReadPositions> {
    return this.http
      .get<ReadPositions>('/api/read-positions')
      .pipe(retry({ delay: (_, attempt) => timer(getRetryDelay(attempt)) }));
  }

  private upload({ id, lastSeq }: Position): Observable<void> {
    return this.http
      .put<void>(`/api/read-positions/${id}`, { seq: lastSeq })
      .pipe(
        retry({
          count: SAVE_ATTEMPTS,
          delay: (_, attempt) => timer(getRetryDelay(attempt)),
        }),
        catchError(() => EMPTY),
      );
  }

  private merge(
    positions: ReadPositions | null,
    newer: ReadPositions,
  ): ReadPositions {
    const merged = { ...positions };

    Object.entries(newer).forEach(([id, seq]) => {
      merged[id] = Math.max(merged[id] ?? 0, seq);
    });

    return merged;
  }

  private load(): ReadPositions | null {
    try {
      return JSON.parse(
        this.storage.getItem(StorageKeys.ReadPositions) ?? 'null',
      );
    } catch {
      return null;
    }
  }

  private save(positions: ReadPositions): void {
    this.positions.set(positions);
    this.storage.setItem(StorageKeys.ReadPositions, JSON.stringify(positions));
  }
}
