import { flattenBundle } from './flatten-bundle';

describe('flattenBundle', () => {
  it('returns an empty bundle for an empty source', () => {
    expect(flattenBundle({})).toEqual({});
  });

  it('joins nested keys with dots', () => {
    const source = { title: 'Home', ui: { header: { language: 'Language' } } };

    expect(flattenBundle(source)).toEqual({
      title: 'Home',
      'ui.header.language': 'Language',
    });
  });
});
