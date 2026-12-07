import { isReservedUsername } from './username';

describe('isReservedUsername', () => {
  it.each(['admin', 'admin1', 'the_admin', 'chatjar_support'])(
    'reserves %s',
    (username) => {
      expect(isReservedUsername(username)).toBe(true);
    },
  );

  it.each(['nino', 'badminton', 'modest'])('allows %s', (username) => {
    expect(isReservedUsername(username)).toBe(false);
  });
});
