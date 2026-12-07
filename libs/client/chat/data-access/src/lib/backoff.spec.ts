import { getRetryDelay } from './backoff';

describe('getRetryDelay', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [1, 1000],
    [2, 2000],
    [5, 16_000],
    [6, 30_000],
    [2000, 30_000],
  ])('waits up to the limit on attempt %i', (attempt, longest) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);

    expect(getRetryDelay(attempt)).toBe(longest / 2);

    random.mockReturnValue(1);

    expect(getRetryDelay(attempt)).toBe(longest);
  });
});
