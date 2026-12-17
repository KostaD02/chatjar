import { createSecret, createSignedHeaders } from './signature';

describe('signature', () => {
  afterEach(() => vi.useRealTimers());

  it('matches the example of the Standard Webhooks specification', () => {
    vi.useFakeTimers({ now: 1614265330 * 1000 });

    expect(
      createSignedHeaders(
        'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw',
        'msg_p5jXN8AQM9LWM0D4loKWxJek',
        '{"test": 2432232314}',
      ),
    ).toEqual({
      'webhook-id': 'msg_p5jXN8AQM9LWM0D4loKWxJek',
      'webhook-timestamp': '1614265330',
      'webhook-signature': 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=',
    });
  });

  it('creates a different secret each time', () => {
    expect(createSecret()).toMatch(/^whsec_[\w+/]{43}=$/);
    expect(createSecret()).not.toBe(createSecret());
  });
});
