import { USERNAME_PATTERN } from './actor';

describe('USERNAME_PATTERN', () => {
  it.each(['nino', 'kosta_02', 'a'.repeat(20)])('allows %s', (username) => {
    expect(username).toMatch(USERNAME_PATTERN);
  });

  it.each(['ab', '2fast', '_nino', 'quiet-otter', 'ნინო', 'a'.repeat(21)])(
    'rejects %s',
    (username) => {
      expect(username).not.toMatch(USERNAME_PATTERN);
    },
  );
});
