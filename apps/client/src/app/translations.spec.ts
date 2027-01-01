import { ERROR_KEYS } from '@chatjar/infra';

import { NETWORK_ERROR_KEY } from '@chatjar/client/infra/util';

import { flattenBundle } from '@chatjar/client/i18n/core';
import { Locale, NestedBundle } from '@chatjar/client/i18n/types';

import ar from '../../public/i18n/ar.json';
import de from '../../public/i18n/de.json';
import en from '../../public/i18n/en.json';
import es from '../../public/i18n/es.json';
import fr from '../../public/i18n/fr.json';
import he from '../../public/i18n/he.json';
import ja from '../../public/i18n/ja.json';
import pl from '../../public/i18n/pl.json';
import ptBR from '../../public/i18n/pt-BR.json';
import ru from '../../public/i18n/ru.json';
import tr from '../../public/i18n/tr.json';
import uk from '../../public/i18n/uk.json';
import zhCN from '../../public/i18n/zh-CN.json';

const BUNDLES: Record<Locale, NestedBundle> = {
  en,
  es,
  de,
  'pt-BR': ptBR,
  uk,
  tr,
  fr,
  pl,
  ru,
  'zh-CN': zhCN,
  ar,
  he,
  ja,
};

const toPlaceholders = (text: string) =>
  (text.match(/{{[^}]*}}/g) ?? []).sort();

describe('translations', () => {
  const english = flattenBundle(en);
  const englishKeys = Object.keys(english).sort();

  it.each(Object.entries(BUNDLES))('%s has no unknown keys', (_, bundle) => {
    expect(englishKeys).toEqual(
      expect.arrayContaining(Object.keys(flattenBundle(bundle))),
    );
  });

  it.each(Object.entries(BUNDLES))('%s keeps the placeholders', (_, bundle) => {
    Object.entries(flattenBundle(bundle)).forEach(([key, text]) => {
      expect([key, toPlaceholders(text)]).toEqual([
        key,
        toPlaceholders(english[key] ?? ''),
      ]);
    });
  });

  it('covers every error key', () => {
    expect(englishKeys).toEqual(
      expect.arrayContaining([...ERROR_KEYS, NETWORK_ERROR_KEY]),
    );
  });
});
