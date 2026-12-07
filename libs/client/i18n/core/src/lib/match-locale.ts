import { Locale, SUPPORTED_LOCALES } from '@chatjar/client/i18n/types';

export function matchLocale(
  candidates: readonly (string | null)[],
): Locale | null {
  for (const candidate of candidates) {
    const language = candidate?.split('-')[0];
    const match = SUPPORTED_LOCALES.find((locale) => locale === language);

    if (match) {
      return match;
    }
  }

  return null;
}
