import { hashPassword, verifyPassword } from './password';

describe('password', () => {
  it('accepts only the password that was hashed', async () => {
    const hash = await hashPassword('correct horse');

    expect(hash).toMatch(/^scrypt\$32768\$8\$3\$[\w-]{22}\$[\w-]{43}$/);
    expect(await verifyPassword('correct horse', hash)).toBe(true);
    expect(await verifyPassword('correct horsf', hash)).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('verifies a hash made with another cost', async () => {
    const hash =
      'scrypt$1024$8$1$c2FsdA$6KWDSVsqnD2gLf9clzZ2QI5Mkx3egJjT1KdsImV5H4s';

    expect(await verifyPassword('old password', hash)).toBe(true);
  });
});
