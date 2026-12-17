import { Logger } from '@nestjs/common';

import { RedisClient } from '@chatjar/server/infra/data-access';

import { PresenceService } from './presence.service';

const createRedis = () => {
  const sets = new Map<string, Set<string>>();
  const transaction = {
    del: vi.fn((key: string) => (sets.delete(key), transaction)),
    sAdd: vi.fn((key: string, members: string | string[]) => {
      sets.set(key, new Set([...(sets.get(key) ?? []), ...[members].flat()]));
      return transaction;
    }),
    sRem: vi.fn((key: string, member: string) => {
      sets.get(key)?.delete(member);
      return transaction;
    }),
    pExpire: vi.fn(() => transaction),
    exec: vi.fn(),
  };
  const client = {
    multi: () => transaction,
    sMembers: async (key: string) => [...(sets.get(key) ?? [])],
    sUnion: async (keys: string[]) => [
      ...new Set(keys.flatMap((key) => [...(sets.get(key) ?? [])])),
    ],
  } as unknown as RedisClient;

  return { client, sets, transaction };
};

describe('PresenceService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('counts people once across servers', async () => {
    const { client } = createRedis();
    const first = new PresenceService(client);
    const second = new PresenceService(client);

    expect(await first.update(['nino', 'luka'])).toBe(2);
    expect(await second.update(['luka', 'quiet-otter'])).toBe(3);
    expect(await first.update([])).toBe(2);
  });

  it('lets everything it saves expire', async () => {
    const { client, sets, transaction } = createRedis();

    await new PresenceService(client).update(['nino']);

    expect(
      transaction.pExpire.mock.calls.map(([key]: string[]) => key),
    ).toEqual(expect.arrayContaining([...sets.keys()]));
  });

  it('removes its people on shutdown', async () => {
    const { client } = createRedis();
    const closing = new PresenceService(client);
    const other = new PresenceService(client);
    await closing.update(['nino']);

    await closing.beforeApplicationShutdown();

    expect(await other.update(['luka'])).toBe(1);
  });

  it('shuts down even when Redis is gone', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { client, transaction } = createRedis();
    transaction.exec.mockRejectedValue(new Error('offline'));

    await expect(
      new PresenceService(client).beforeApplicationShutdown(),
    ).resolves.toBeUndefined();
  });
});
