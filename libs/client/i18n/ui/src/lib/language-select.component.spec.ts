import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of } from 'rxjs';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { Locale } from '@chatjar/client/i18n/types';

import { LanguageSelectComponent } from './language-select.component';

vi.mock('@chatjar/client/i18n/types', async (original) => ({
  ...(await original<object>()),
  LOCALE_LABELS: { en: 'English', de: 'Deutsch' },
  SUPPORTED_LOCALES: ['en', 'de'],
}));

// * Only English ships for now, a second language keeps switching covered
const GERMAN = 'de' as Locale;

const setup = async (canLoad = true) => {
  const locale = signal<Locale>('en');
  const i18n = {
    locale,
    translate: (key: string) => `${key}:${locale()}`,
    setLocale: vi.fn((next: Locale) => {
      if (canLoad) {
        locale.set(next);
      }

      return of(canLoad);
    }),
  };

  TestBed.configureTestingModule({
    providers: [{ provide: I18nService, useValue: i18n }],
  });

  const fixture = TestBed.createComponent(LanguageSelectComponent);
  await fixture.whenStable();

  const select: HTMLSelectElement =
    fixture.nativeElement.querySelector('select');
  const choose = async (next: Locale) => {
    select.value = next;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  return { select, choose, i18n };
};

describe('LanguageSelectComponent', () => {
  it('lists the locales with the current one selected', async () => {
    const { select } = await setup();

    expect([...select.options].map(({ value }) => value)).toEqual([
      'en',
      GERMAN,
    ]);
    expect(select.value).toBe('en');
  });

  it('switches the locale and updates translated text', async () => {
    const { select, choose, i18n } = await setup();

    await choose(GERMAN);

    expect(i18n.setLocale).toHaveBeenCalledWith(GERMAN);
    expect(select.value).toBe(GERMAN);
    expect(select.getAttribute('aria-label')).toBe('ui.header.language:de');
  });

  it('goes back to the current locale when switching fails', async () => {
    const { select, choose } = await setup(false);

    await choose(GERMAN);

    expect(select.value).toBe('en');
  });
});
