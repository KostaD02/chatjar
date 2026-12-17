import { toSlug } from './slug';

describe('toSlug', () => {
  it.each([
    ['General', 'general'],
    ['  Off topic & memes! ', 'off-topic-memes'],
    ['Привет мир', 'привет-мир'],
    ['C++', 'c'],
  ])('turns "%s" into "%s"', (name, slug) => {
    expect(toSlug(name)).toBe(slug);
  });
});
