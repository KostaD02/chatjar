import { createToken, hashToken } from './token';

describe('token', () => {
  it('creates a different URL-safe token each time', () => {
    const token = createToken();

    expect(token).toMatch(/^[\w-]{43}$/);
    expect(createToken()).not.toBe(token);
  });

  it('hashes a token the same way every time', () => {
    expect(hashToken('token')).toBe(hashToken('token'));
    expect(hashToken('token')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken('other')).not.toBe(hashToken('token'));
  });
});
