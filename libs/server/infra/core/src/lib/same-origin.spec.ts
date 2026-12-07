import { isSameOrigin } from './same-origin';

describe('isSameOrigin', () => {
  it.each([
    ['a same-origin fetch', { 'sec-fetch-site': 'same-origin' }],
    ['a direct visit', { 'sec-fetch-site': 'none' }],
    [
      'a matching origin',
      { origin: 'http://10.0.0.5:3000', host: '10.0.0.5:3000' },
    ],
    ['a client without an origin', { host: 'chat.example' }],
  ])('allows %s', (_, headers) => {
    expect(isSameOrigin(headers)).toBe(true);
  });

  it.each([
    ['a cross-site fetch', { 'sec-fetch-site': 'cross-site' }],
    ['a sibling subdomain', { 'sec-fetch-site': 'same-site' }],
    ['another origin', { origin: 'http://evil.example', host: 'chat.example' }],
    ['another port', { origin: 'http://localhost:1', host: 'localhost:2' }],
    ['an opaque origin', { origin: 'null', host: 'chat.example' }],
  ])('rejects %s', (_, headers) => {
    expect(isSameOrigin(headers)).toBe(false);
  });
});
