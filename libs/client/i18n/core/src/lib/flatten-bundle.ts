import { FlatBundle, NestedBundle } from '@chatjar/client/i18n/types';

export function flattenBundle(source: NestedBundle, prefix = ''): FlatBundle {
  return Object.entries(source).reduce<FlatBundle>((bundle, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;

    return typeof value === 'string'
      ? { ...bundle, [path]: value }
      : { ...bundle, ...flattenBundle(value, path) };
  }, {});
}
