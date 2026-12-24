import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { StorageKeys } from '@chatjar/client/infra/types';

import { Locale } from '@chatjar/client/i18n/types';

import { I18nService } from './i18n.service';

const EN = { greeting: 'Hi {{ name }}', only: { english: 'English only' } };
const DE = { greeting: 'Hallo {{ name }}' };

vi.mock('@chatjar/client/i18n/types', async (original) => ({
  ...(await original<object>()),
  LOCALE_LABELS: { en: 'English', de: 'Deutsch' },
  SUPPORTED_LOCALES: ['en', 'de'],
}));

// * Only English ships for now, a second language keeps switching covered
const GERMAN = 'de' as Locale;

const setup = (storedLocale?: string) => {
  if (storedLocale) {
    localStorage.setItem(StorageKeys.Locale, storedLocale);
  }

  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });

  return {
    service: TestBed.inject(I18nService),
    http: TestBed.inject(HttpTestingController),
  };
};

describe('I18nService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('picks the locale from the browser languages', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr', 'de-AT']);

    expect(setup().service.locale()).toBe(GERMAN);
  });

  it('prefers the stored locale and ignores an unknown one', () => {
    expect(setup(GERMAN).service.locale()).toBe(GERMAN);

    TestBed.resetTestingModule();

    expect(setup('xx').service.locale()).toBe('en');
  });

  it('loads the active locale with English as the fallback', () => {
    const { service, http } = setup(GERMAN);

    service.load().subscribe();
    http.expectOne('/i18n/de.json').flush(DE);
    http.expectOne('/i18n/en.json').flush(EN);

    expect(service.translate('greeting', { name: 'Nino' })).toBe('Hallo Nino');
    expect(service.translate('only.english')).toBe('English only');
    expect(service.translate('missing.key')).toBe('missing.key');
  });

  it('completes loading when a bundle fails', () => {
    const { service, http } = setup();
    const results: boolean[] = [];

    service.load().subscribe((isLoaded) => results.push(isLoaded));
    http.expectOne('/i18n/en.json').error(new ProgressEvent('error'));

    expect(results).toEqual([false]);
  });

  it('switches, stores and applies a new locale', () => {
    const { service, http } = setup();

    service.setLocale(GERMAN).subscribe();
    http.expectOne('/i18n/de.json').flush(DE);
    TestBed.tick();

    expect(service.locale()).toBe(GERMAN);
    expect(localStorage.getItem(StorageKeys.Locale)).toBe(GERMAN);
    expect(document.documentElement.lang).toBe(GERMAN);
  });

  it('keeps the current locale when the new bundle fails', () => {
    const { service, http } = setup();

    service.setLocale(GERMAN).subscribe();
    http.expectOne('/i18n/de.json').error(new ProgressEvent('error'));

    expect(service.locale()).toBe('en');
    expect(localStorage.getItem(StorageKeys.Locale)).toBeNull();
  });

  it('fetches each bundle once', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/i18n/en.json').flush(EN);
    service.setLocale('en').subscribe();

    http.expectNone('/i18n/en.json');
  });
});
