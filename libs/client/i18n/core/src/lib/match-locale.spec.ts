import { matchLocale } from './match-locale';

describe('matchLocale', () => {
  it('returns the first supported candidate', () => {
    expect(matchLocale([null, 'xx', 'ka', 'en'])).toBe('ka');
  });

  it('ignores the region', () => {
    expect(matchLocale(['ka-GE'])).toBe('ka');
  });

  it('returns null when nothing matches', () => {
    expect(matchLocale(['xx', null])).toBeNull();
  });
});
