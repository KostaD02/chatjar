import { Logger } from '@nestjs/common';

import { ExceptionService } from '@chatjar/server/infra/core';

import { LockService } from './lock.service';
import { RedisClient } from './redis.provider';

const setup = () => {
  const keys = new Set<string>();
  const redis = {
    set: vi.fn(async (key: string) =>
      keys.has(key) ? null : (keys.add(key), 'OK'),
    ),
    del: vi.fn(async (key: string) => keys.delete(key)),
  };
  const service = new LockService(
    redis as unknown as RedisClient,
    new ExceptionService(),
  );

  return { service, redis };
};

describe('LockService', () => {
  beforeEach(() =>
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined),
  );
  afterEach(() => vi.restoreAllMocks());

  it('refuses a second task with the same name while the first one runs', async () => {
    const { service } = setup();
    let finish = (): void => undefined;
    const first = service.run(
      'bots:1',
      () => new Promise<void>((resolve) => (finish = resolve)),
    );

    await expect(service.run('bots:1', async () => 2)).rejects.toMatchObject({
      status: 429,
    });
    expect(await service.run('bots:2', async () => 2)).toBe(2);

    await vi.waitFor(() => finish());
    await first;

    expect(await service.run('bots:1', async () => 3)).toBe(3);
  });

  it('lets go after a failed task', async () => {
    const { service } = setup();

    await expect(
      service.run('bots:1', () => Promise.reject(new Error('taken'))),
    ).rejects.toThrow('taken');

    expect(await service.run('bots:1', async () => 1)).toBe(1);
  });

  it('refuses when Redis is down, but keeps the result of a finished task', async () => {
    const { service, redis } = setup();

    redis.del.mockRejectedValueOnce(new Error('offline'));

    expect(await service.run('bots:1', async () => 1)).toBe(1);

    redis.set.mockRejectedValueOnce(new Error('offline'));

    await expect(service.run('bots:2', async () => 1)).rejects.toMatchObject({
      status: 503,
    });
  });
});
