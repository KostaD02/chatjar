import { Locale } from '@chatjar/client/i18n/types';

import { matchLocale } from './match-locale';

vi.mock('@chatjar/client/i18n/types', async (original) => ({
  ...(await original<object>()),
  LOCALE_LABELS: { en: 'English', de: 'Deutsch' },
  SUPPORTED_LOCALES: ['en', 'de'],
}));

// * Only English ships for now, a second language keeps switching covered
const GERMAN = 'de' as Locale;

describe('matchLocale', () => {
  it('returns the first supported candidate', () => {
    expect(matchLocale([null, 'xx', 'de', 'en'])).toBe(GERMAN);
  });

  it('ignores the region', () => {
    expect(matchLocale(['de-AT'])).toBe(GERMAN);
  });

  it('returns null when nothing matches', () => {
    expect(matchLocale(['xx', null])).toBeNull();
  });
});
