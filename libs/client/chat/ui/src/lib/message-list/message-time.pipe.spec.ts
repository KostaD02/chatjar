import { MessageTimePipe } from './message-time.pipe';

describe('MessageTimePipe', () => {
  const pipe = new MessageTimePipe();

  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 0, 2, 12) }));
  afterEach(() => vi.useRealTimers());

  it('shows only the time for today', () => {
    const today = new Date(2026, 0, 2, 9, 5).toISOString();

    expect(pipe.transform(today, 'en-GB')).toBe('09:05');
  });

  it('adds the date for older messages', () => {
    const yesterday = new Date(2026, 0, 1, 9, 5).toISOString();

    expect(pipe.transform(yesterday, 'en-GB')).toBe('01/01/2026, 09:05');
  });
});
