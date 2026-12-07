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

  it('names invalid variables without printing their values', () => {
    const env = { DATABASE_URL: 'root:secret@db', GUESTS_PER_MINUTE: 'many' };

    expect(() => validateEnv(env)).toThrow(
      /^Invalid environment variables: DATABASE_URL, GUESTS_PER_MINUTE$/,
    );
  });
});
