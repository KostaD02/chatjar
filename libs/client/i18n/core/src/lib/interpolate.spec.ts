import { interpolate } from './interpolate';

describe('interpolate', () => {
  it('returns the template unchanged without params', () => {
    expect(interpolate('Hi {{ name }}')).toBe('Hi {{ name }}');
  });

  it('replaces every placeholder, including falsy values', () => {
    expect(
      interpolate('{{name}} has {{ count }} of {{count}}', {
        name: 'otter',
        count: 0,
      }),
    ).toBe('otter has 0 of 0');
  });

  it('keeps unknown placeholders', () => {
    expect(interpolate('{{ a }} {{ b }}', { a: 1 })).toBe('1 {{ b }}');
  });
});
