import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { StorageKeys } from '@chatjar/client/infra/types';

import { I18nService } from './i18n.service';

const EN = { greeting: 'Hi {{ name }}', only: { english: 'English only' } };
const DE = { greeting: 'Hallo {{ name }}' };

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

const pickElsewhere = (locale: string) => {
  localStorage.setItem(StorageKeys.Locale, locale);
  window.dispatchEvent(
    new StorageEvent('storage', { key: StorageKeys.Locale }),
  );
};

describe('I18nService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('picks the locale from the browser languages', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['it', 'de-AT']);

    expect(setup().service.locale()).toBe('de');
  });

  it('prefers the stored locale and ignores an unknown one', () => {
    expect(setup('de').service.locale()).toBe('de');

    TestBed.resetTestingModule();

    expect(setup('xx').service.locale()).toBe('en');
  });

  it('loads the active locale with English as the fallback', () => {
    const { service, http } = setup('de');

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

    service.setLocale('de').subscribe();
    http.expectOne('/i18n/de.json').flush(DE);
    TestBed.tick();

    expect(service.locale()).toBe('de');
    expect(localStorage.getItem(StorageKeys.Locale)).toBe('de');
    expect(document.documentElement.lang).toBe('de');
  });

  it.each(['ar', 'he'] as const)('turns the page around for %s', (locale) => {
    const { service, http } = setup();
    const { documentElement } = document;
    TestBed.tick();

    expect(documentElement.dir).toBe('ltr');

    service.setLocale(locale).subscribe();
    http.expectOne(`/i18n/${locale}.json`).flush({});
    TestBed.tick();

    expect(documentElement.dir).toBe('rtl');
  });

  it('keeps the current locale when the new bundle fails', () => {
    const { service, http } = setup();

    service.setLocale('de').subscribe();
    http.expectOne('/i18n/de.json').error(new ProgressEvent('error'));

    expect(service.locale()).toBe('en');
    expect(localStorage.getItem(StorageKeys.Locale)).toBeNull();
  });

  it('follows a locale picked in another tab', () => {
    const { service, http } = setup();

    pickElsewhere('de');

    expect(service.locale()).toBe('en');

    http.expectOne('/i18n/de.json').flush(DE);

    expect(service.locale()).toBe('de');
    expect(service.translate('greeting', { name: 'Nino' })).toBe('Hallo Nino');
  });

  it('ignores an unknown locale from another tab', () => {
    const { service } = setup();

    pickElsewhere('xx');

    expect(service.locale()).toBe('en');
  });

  it('fetches each bundle once', () => {
    const { service, http } = setup();

    service.load().subscribe();
    http.expectOne('/i18n/en.json').flush(EN);
    service.setLocale('en').subscribe();

    http.expectNone('/i18n/en.json');
  });
});
