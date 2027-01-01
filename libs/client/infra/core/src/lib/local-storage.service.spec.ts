import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { StorageKeys } from '@chatjar/client/infra/types';

import { LocalStorageService } from './local-storage.service';

describe('LocalStorageService', () => {
  afterEach(() => localStorage.clear());

  it('returns null for a missing item', () => {
    const service = TestBed.inject(LocalStorageService);

    expect(service.getItem(StorageKeys.Theme)).toBeNull();
  });

  it('reads back a stored item', () => {
    const service = TestBed.inject(LocalStorageService);

    service.setItem(StorageKeys.Theme, 'light');

    expect(service.getItem(StorageKeys.Theme)).toBe('light');
  });

  it('reports changes from other tabs', () => {
    const service = TestBed.inject(LocalStorageService);
    const keys: (string | null)[] = [];
    const subscription = service.changes$.subscribe(({ key }) =>
      keys.push(key),
    );

    window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'locale' }));
    subscription.unsubscribe();

    expect(keys).toEqual(['theme', 'locale']);
  });

  it('stays usable when the browser blocks storage', () => {
    const defaultView = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      get localStorage(): Storage {
        throw new DOMException('Access is denied', 'SecurityError');
      },
    };
    TestBed.configureTestingModule({
      providers: [
        LocalStorageService,
        { provide: DOCUMENT, useValue: { defaultView } },
      ],
    });
    const service = TestBed.inject(LocalStorageService);

    expect(() => service.setItem(StorageKeys.Theme, 'light')).not.toThrow();
    expect(service.getItem(StorageKeys.Theme)).toBeNull();
  });
});
