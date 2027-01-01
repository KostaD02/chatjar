import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { filter, tap } from 'rxjs';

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

  constructor() {
    this.storage.changes$
      .pipe(
        filter(({ key }) => key === StorageKeys.Theme),
        tap(() =>
          this.apply(
            this.storage.getItem(StorageKeys.Theme) === ThemeEnum.Light
              ? ThemeEnum.Light
              : ThemeEnum.Dark,
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  toggle(): void {
    const next =
      this._theme() === ThemeEnum.Dark ? ThemeEnum.Light : ThemeEnum.Dark;

    this.apply(next);
    this.storage.setItem(StorageKeys.Theme, next);
  }

  private apply(theme: Theme): void {
    this._theme.set(theme);
    this.document.documentElement.dataset['theme'] = theme;
  }
}
