import { HttpClient } from '@angular/common/http';
import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  catchError,
  EMPTY,
  filter,
  forkJoin,
  map,
  Observable,
  of,
  switchMap,
  tap,
} from 'rxjs';

import { LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

import {
  flattenBundle,
  interpolate,
  matchLocale,
} from '@chatjar/client/i18n/core';
import {
  DEFAULT_LOCALE,
  FlatBundle,
  Locale,
  NestedBundle,
  RTL_LOCALES,
  TranslationParams,
} from '@chatjar/client/i18n/types';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly storage = inject(LocalStorageService);

  private readonly bundles = signal<Partial<Record<Locale, FlatBundle>>>({});
  private readonly _locale = signal<Locale>(this.resolveInitialLocale());

  readonly locale = this._locale.asReadonly();

  constructor() {
    effect(() => {
      const root = this.document.documentElement;

      root.lang = this.locale();
      root.dir = RTL_LOCALES.includes(this.locale()) ? 'rtl' : 'ltr';
    });

    this.storage.changes$
      .pipe(
        filter(({ key }) => key === StorageKeys.Locale),
        map(() => matchLocale([this.storage.getItem(StorageKeys.Locale)])),
        switchMap((locale) => (locale ? this.applyLocale(locale) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  load(): Observable<boolean> {
    const locales = new Set([this.locale(), DEFAULT_LOCALE]);

    return forkJoin([...locales].map((locale) => this.loadBundle(locale))).pipe(
      map((results) => results.every(Boolean)),
    );
  }

  setLocale(locale: Locale): Observable<boolean> {
    return this.applyLocale(locale).pipe(
      tap((isLoaded) => {
        if (isLoaded) {
          this.storage.setItem(StorageKeys.Locale, locale);
        }
      }),
    );
  }

  translate(key: string, params?: TranslationParams): string {
    const bundles = this.bundles();
    const template =
      bundles[this.locale()]?.[key] ?? bundles[DEFAULT_LOCALE]?.[key] ?? key;

    return interpolate(template, params);
  }

  private applyLocale(locale: Locale): Observable<boolean> {
    return this.loadBundle(locale).pipe(
      tap((isLoaded) => {
        if (isLoaded) {
          this._locale.set(locale);
        }
      }),
    );
  }

  private loadBundle(locale: Locale): Observable<boolean> {
    if (this.bundles()[locale]) {
      return of(true);
    }

    return this.http.get<NestedBundle>(`/i18n/${locale}.json`).pipe(
      tap((bundle) =>
        this.bundles.update((bundles) => ({
          ...bundles,
          [locale]: flattenBundle(bundle),
        })),
      ),
      map(() => true),
      catchError(() => of(false)),
    );
  }

  private resolveInitialLocale(): Locale {
    const stored = this.storage.getItem(StorageKeys.Locale);
    const preferred = this.document.defaultView?.navigator.languages ?? [];

    return matchLocale([stored, ...preferred]) ?? DEFAULT_LOCALE;
  }
}
