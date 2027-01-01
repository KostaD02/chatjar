export const LOCALE_LABELS = {
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
  'pt-BR': 'Português (Brasil)',
  uk: 'Українська',
  tr: 'Türkçe',
  fr: 'Français',
  pl: 'Polski',
  ru: 'Русский',
  'zh-CN': '简体中文',
  ja: '日本語',
  he: 'עברית',
  ar: 'العربية',
} as const;

export type Locale = keyof typeof LOCALE_LABELS;

export const SUPPORTED_LOCALES = Object.keys(LOCALE_LABELS) as Locale[];

export const DEFAULT_LOCALE: Locale = 'en';
export const RTL_LOCALES: readonly Locale[] = ['ar', 'he'];

export type TranslationParams = Record<string, string | number>;
export type FlatBundle = Record<string, string>;
export interface NestedBundle {
  [key: string]: string | NestedBundle;
}
