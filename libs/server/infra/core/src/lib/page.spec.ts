import { toPage } from './page';

const double = (value: number) => value * 2;

describe('toPage', () => {
  it('leaves out the extra document and says there are more', () => {
    expect(toPage([1, 2, 3], 2, double)).toEqual({
      items: [2, 4],
      hasMore: true,
    });
  });

  it('knows the last page', () => {
    expect(toPage([1, 2], 2, double)).toEqual({
      items: [2, 4],
      hasMore: false,
    });
  });
});
