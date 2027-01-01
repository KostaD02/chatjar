import { DOCUMENT, inject, Injectable } from '@angular/core';

import { fromEvent } from 'rxjs';

import { StorageKey } from '@chatjar/client/infra/types';

@Injectable({ providedIn: 'root' })
export class LocalStorageService {
  private readonly document = inject(DOCUMENT);

  readonly changes$ = fromEvent<StorageEvent>(
    this.document.defaultView as Window,
    'storage',
  );

  // * Browsers that block site data throw on any localStorage access
  getItem(key: StorageKey): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  setItem(key: StorageKey, value: string): void {
    try {
      this.document.defaultView?.localStorage.setItem(key, value);
    } catch {
      return;
    }
  }
}
