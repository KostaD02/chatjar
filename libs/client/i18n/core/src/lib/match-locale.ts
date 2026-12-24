import { Locale, SUPPORTED_LOCALES } from '@chatjar/client/i18n/types';

// * Without the exact region, any region of the same language will do
export function matchLocale(
  candidates: readonly (string | null)[],
): Locale | null {
  for (const candidate of candidates) {
    const wanted = candidate?.toLowerCase();
    const match =
      SUPPORTED_LOCALES.find((locale) => locale.toLowerCase() === wanted) ??
      SUPPORTED_LOCALES.find(
        (locale) => toLanguage(locale) === toLanguage(wanted),
      );

    if (match) {
      return match;
    }
  }

  return null;
}

function toLanguage(locale: string | undefined): string | undefined {
  return locale?.toLowerCase().split('-')[0];
}
