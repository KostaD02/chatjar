import 'reflect-metadata';

import { validateEnv } from './env-variables';

describe('validateEnv', () => {
  it('falls back to the dev defaults', () => {
    expect(validateEnv({})).toMatchObject({
      PORT: '3000',
      GUESTS_PER_MINUTE: 60,
    });
  });

  it('reads and converts given values', () => {
    const env = {
      DATABASE_URL: 'mongodb://one:27017,two:27017/chatjar',
      GUESTS_PER_MINUTE: '5',
    };

    expect(validateEnv(env)).toMatchObject({ ...env, GUESTS_PER_MINUTE: 5 });
  });

  it('reads true and false', () => {
    expect(validateEnv({}).ALLOW_GUESTS).toBe(true);
    expect(validateEnv({ ALLOW_GUESTS: 'true' }).ALLOW_GUESTS).toBe(true);
    expect(validateEnv({ ALLOW_GUESTS: 'false' }).ALLOW_GUESTS).toBe(false);
    expect(() => validateEnv({ ALLOW_GUESTS: 'no' })).toThrow(/ALLOW_GUESTS$/);
  });

  it('refuses the dev encryption key in production', () => {
    const env = { NODE_ENV: 'production' };
    const key = 'a1'.repeat(32);

    expect(() => validateEnv(env)).toThrow(/ENCRYPTION_KEY$/);
    expect(validateEnv({ ...env, ENCRYPTION_KEY: key })).toMatchObject({
      ENCRYPTION_KEY: key,
    });
  });

  it('names invalid variables without printing their values', () => {
    const env = { DATABASE_URL: 'root:secret@db', GUESTS_PER_MINUTE: 'many' };

    expect(() => validateEnv(env)).toThrow(
      /^Invalid environment variables: DATABASE_URL, GUESTS_PER_MINUTE$/,
    );
  });
});
