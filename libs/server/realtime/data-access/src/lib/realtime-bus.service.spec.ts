import { Logger } from '@nestjs/common';

import { RedisClient } from '@chatjar/server/infra/data-access';

import { RealtimeBus, RealtimeSignal } from './realtime-bus.service';

const setup = async () => {
  const listeners: ((message: string) => void)[] = [];
  const subscriber = {
    isOpen: true,
    on: vi.fn(),
    connect: vi.fn(),
    close: vi.fn(),
    subscribe: vi.fn((_: string, listener: (message: string) => void) =>
      listeners.push(listener),
    ),
  };
  const redis = {
    duplicate: () => subscriber,
    publish: vi.fn(async (_: string, message: string) =>
      listeners.forEach((listener) => listener(message)),
    ),
  };
  const bus = new RealtimeBus(redis as unknown as RedisClient);
  const received: RealtimeSignal[] = [];

  bus.signals$.subscribe((signal) => received.push(signal));
  await bus.onModuleInit();

  return { bus, redis, subscriber, received };
};

describe('RealtimeBus', () => {
  afterEach(() => vi.restoreAllMocks());

  it('delivers published signals to subscribers', async () => {
    const { bus, received } = await setup();

    await bus.disconnect(['session-1']);
    await bus.refresh(['bot-1']);

    expect(received).toEqual([
      { type: 'disconnect', ids: ['session-1'] },
      { type: 'refresh', ids: ['bot-1'] },
    ]);
  });

  it('sends an event to everyone except its audience', async () => {
    const { bus, received } = await setup();
    const audience = { actorIds: ['user-1'], includesAdmins: true };

    await bus.emitToOthers(
      { type: 'channel.deleted', channelId: 'channel-1', data: {} },
      audience,
    );

    expect(received).toEqual([
      expect.objectContaining({
        event: expect.objectContaining({ type: 'channel.deleted', version: 1 }),
        audience,
        isInverted: true,
      }),
    ]);
  });

  it('logs a failed broadcast instead of throwing', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { bus, redis } = await setup();
    redis.publish.mockRejectedValue(new Error('offline'));

    await bus.disconnect(['session-1']);

    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it('closes its connection on shutdown', async () => {
    const { bus, subscriber } = await setup();

    await bus.onApplicationShutdown();

    expect(subscriber.close).toHaveBeenCalledTimes(1);
  });
});
