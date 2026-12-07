export const ThemeEnum = {
  Dark: 'dark',
  Light: 'light',
} as const;

export type Theme = (typeof ThemeEnum)[keyof typeof ThemeEnum];
