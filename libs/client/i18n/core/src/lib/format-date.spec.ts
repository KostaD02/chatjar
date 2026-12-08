import { formatDate } from './format-date';

describe('formatDate', () => {
  const date = new Date(2026, 0, 1, 21, 5).toISOString();

  it('uses the format of the locale', () => {
    expect(formatDate(date, 'en', { timeStyle: 'short' })).toMatch(/9:05\sPM/);
  });

  it('falls back to 24-hour time for an unknown locale', () => {
    expect(formatDate(date, 'xx', { timeStyle: 'short' })).toBe('21:05');
  });
});
