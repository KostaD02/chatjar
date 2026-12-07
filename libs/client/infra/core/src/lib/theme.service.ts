import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

import { StorageKeys, Theme, ThemeEnum } from '@chatjar/client/infra/types';

import { LocalStorageService } from './local-storage.service';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(LocalStorageService);

  // * index.html applies the stored theme before the first paint
  private readonly _theme = signal<Theme>(
    this.document.documentElement.dataset['theme'] === ThemeEnum.Light
      ? ThemeEnum.Light
      : ThemeEnum.Dark,
  );

  readonly theme = this._theme.asReadonly();

  toggle(): void {
    const next =
      this._theme() === ThemeEnum.Dark ? ThemeEnum.Light : ThemeEnum.Dark;

    this._theme.set(next);
    this.document.documentElement.dataset['theme'] = next;
    this.storage.setItem(StorageKeys.Theme, next);
  }
}
