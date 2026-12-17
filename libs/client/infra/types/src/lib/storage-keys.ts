export const StorageKeys = {
  Locale: 'locale',
  ReadPositions: 'read-positions',
  Theme: 'theme',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
