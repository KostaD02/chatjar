export const StorageKeys = {
  Locale: 'locale',
  Theme: 'theme',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
