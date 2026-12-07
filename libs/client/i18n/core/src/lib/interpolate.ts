import { TranslationParams } from '@chatjar/client/i18n/types';

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

export function interpolate(
  template: string,
  params: TranslationParams = {},
): string {
  return template.replace(PLACEHOLDER, (match, name: string) =>
    String(params[name] ?? match),
  );
}
