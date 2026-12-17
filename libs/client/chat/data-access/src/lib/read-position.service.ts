import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { filter, fromEvent, tap } from 'rxjs';

import { Channel } from '@chatjar/infra';

import { LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

type Positions = Record<string, number>;

@Injectable({ providedIn: 'root' })
export class ReadPositionService {
  private readonly storage = inject(LocalStorageService);
  private readonly window = inject(DOCUMENT).defaultView as Window;

  private readonly positions = signal<Positions>(this.load() ?? {});

  constructor() {
    // * Sent by the browser when another tab saves something
    fromEvent<StorageEvent>(this.window, 'storage')
      .pipe(
        filter(({ key }) => key === StorageKeys.ReadPositions),
        tap(() => this.positions.set(this.load() ?? {})),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  // * On the very first visit everything but DMs counts as read
  sync(channels: readonly Channel[]): void {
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

  // * Own messages are read, unless something before them isn't
  markSent(id: string, seq: number): void {
    if (!this.isUnread({ id, lastSeq: seq - 1 })) {
      this.markRead({ id, lastSeq: seq });
    }
  }

  markRead({ id, lastSeq }: Pick<Channel, 'id' | 'lastSeq'>): void {
    if (this.isUnread({ id, lastSeq })) {
      // * Another tab may have read other channels in the meantime
      this.save({ ...this.positions(), ...this.load(), [id]: lastSeq });
    }
  }

  isUnread({ id, lastSeq }: Pick<Channel, 'id' | 'lastSeq'>): boolean {
    return lastSeq > (this.positions()[id] ?? 0);
  }

  private load(): Positions | null {
    try {
      return JSON.parse(
        this.storage.getItem(StorageKeys.ReadPositions) ?? 'null',
      );
    } catch {
      return null;
    }
  }

  private save(positions: Positions): void {
    this.positions.set(positions);
    this.storage.setItem(StorageKeys.ReadPositions, JSON.stringify(positions));
  }
}
