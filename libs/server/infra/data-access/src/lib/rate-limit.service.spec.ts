import { Logger } from '@nestjs/common';

import { ExceptionService } from '@chatjar/server/infra/core';

import { RateLimitService } from './rate-limit.service';
import { RedisClient } from './redis.provider';

const setup = () => {
  const counts = new Map<string, number>();
  const execTyped = vi.fn();
  const transaction = {
    incr: vi.fn((key: string) => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      execTyped.mockResolvedValueOnce([counts.get(key), 1]);

      return transaction;
    }),
    expire: vi.fn(() => transaction),
    execTyped,
  };
  const redis = { multi: () => transaction } as unknown as RedisClient;
  const service = new RateLimitService(redis, new ExceptionService());

  return { service, transaction };
};

describe('RateLimitService', () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('allows requests up to the limit', async () => {
    const { service } = setup();

    expect(await service.consume('guests', 2, 60)).toBe(true);
    expect(await service.consume('guests', 2, 60)).toBe(true);
    expect(await service.consume('guests', 2, 60)).toBe(false);
  });

  it('starts over in the next window', async () => {
    const { service, transaction } = setup();

    await service.consume('guests', 1, 60);
    vi.setSystemTime(60_000);

    expect(await service.consume('guests', 1, 60)).toBe(true);
    expect(transaction.expire).toHaveBeenLastCalledWith('rate:guests:1', 60);
  });

  it('counts each name separately', async () => {
    const { service } = setup();

    await service.consume('guests', 1, 60);

    expect(await service.consume('messages', 1, 60)).toBe(true);
  });

  it('refuses the request when Redis is down', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service, transaction } = setup();
    transaction.execTyped.mockReset().mockRejectedValue(new Error('offline'));
    transaction.incr.mockReturnValue(transaction);

    await expect(service.consume('guests', 1, 60)).rejects.toMatchObject({
      status: 503,
    });
  });
});
