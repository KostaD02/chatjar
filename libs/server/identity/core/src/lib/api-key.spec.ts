import { readApiKey } from './api-key';

describe('readApiKey', () => {
  it.each(['Bearer cj_key', 'bearer cj_key'])('reads %s', (authorization) => {
    expect(readApiKey({ authorization })).toBe('cj_key');
  });

  it.each([undefined, 'cj_key', 'Basic cj_key', 'Bearer '])(
    'finds nothing in %s',
    (authorization) => {
      expect(readApiKey({ authorization })).toBeNull();
    },
  );
});
