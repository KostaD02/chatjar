export const StorageKeys = {
  EditorMode: 'editor-mode',
  Locale: 'locale',
  ReadPositions: 'read-positions',
  Theme: 'theme',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];
