import { matchLocale } from './match-locale';

describe('matchLocale', () => {
  it('returns the first supported candidate', () => {
    expect(matchLocale([null, 'xx', 'de', 'en'])).toBe('de');
  });

  it('ignores the region', () => {
    expect(matchLocale(['de-AT'])).toBe('de');
  });

  it('prefers the exact region, then any region of the language', () => {
    expect(matchLocale(['pt-br'])).toBe('pt-BR');
    expect(matchLocale(['pt-PT'])).toBe('pt-BR');
    expect(matchLocale(['zh'])).toBe('zh-CN');
  });

  it('returns null when nothing matches', () => {
    expect(matchLocale(['xx', null])).toBeNull();
  });
});
