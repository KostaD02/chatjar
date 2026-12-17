import { inject, Injectable, signal } from '@angular/core';

import { Channel } from '@chatjar/infra';

import { LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

type Positions = Record<string, number>;

@Injectable({ providedIn: 'root' })
export class ReadPositionService {
  private readonly storage = inject(LocalStorageService);

  private readonly positions = signal<Positions>(this.load() ?? {});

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

  markRead({ id, lastSeq }: Channel): void {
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
