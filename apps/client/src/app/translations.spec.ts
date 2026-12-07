import { ERROR_KEYS } from '@chatjar/infra';

import { NETWORK_ERROR_KEY } from '@chatjar/client/infra/util';

import { flattenBundle } from '@chatjar/client/i18n/core';
import { Locale, NestedBundle } from '@chatjar/client/i18n/types';

import en from '../../public/i18n/en.json';
import ka from '../../public/i18n/ka.json';

const BUNDLES: Record<Locale, NestedBundle> = { en, ka };

describe('translations', () => {
  const englishKeys = Object.keys(flattenBundle(en)).sort();

  it.each(Object.entries(BUNDLES))('%s has no unknown keys', (_, bundle) => {
    expect(englishKeys).toEqual(
      expect.arrayContaining(Object.keys(flattenBundle(bundle))),
    );
  });

  it('covers every error key', () => {
    expect(englishKeys).toEqual(
      expect.arrayContaining([...ERROR_KEYS, NETWORK_ERROR_KEY]),
    );
  });
});
