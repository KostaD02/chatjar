export const LOCALE_LABELS = {
  en: 'English',
  ka: 'ქართული',
} as const;

export type Locale = keyof typeof LOCALE_LABELS;

export const SUPPORTED_LOCALES = Object.keys(LOCALE_LABELS) as Locale[];

export const DEFAULT_LOCALE: Locale = 'en';

export type TranslationParams = Record<string, string | number>;
export type FlatBundle = Record<string, string>;
export interface NestedBundle {
  [key: string]: string | NestedBundle;
}
