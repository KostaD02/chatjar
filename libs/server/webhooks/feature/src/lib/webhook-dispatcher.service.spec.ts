import { Subject } from 'rxjs';

import { EncryptionService } from '@chatjar/server/infra/core';

import { ActorService } from '@chatjar/server/identity/feature';
import {
  DeliveryRepository,
  WebhookOutbox,
  WebhookRepository,
} from '@chatjar/server/webhooks/domain';

import { WebhookDispatcher } from './webhook-dispatcher.service';
import { WebhookSender } from './webhook-sender.service';

const NOW = new Date('2026-01-01T12:00:00Z');
const WEBHOOK = {
  id: 'hook-1',
  ownerId: 'user-1',
  actorId: 'bot-1',
  url: 'https://example.com/hook',
  encryptedSecret: 'sealed whsec_x',
  isActive: true,
};

const buildDelivery = (attempts = 1, webhookId = 'hook-1') => ({
  id: `delivery-${webhookId}`,
  webhookId,
  eventId: 'event-1',
  encryptedBody: 'sealed {}',
  attempts,
});

const setup = async (waiting: ReturnType<typeof buildDelivery>[]) => {
  const webhooks = {
    findWithSecret: vi.fn().mockResolvedValue(WEBHOOK),
    markDelivered: vi.fn(),
    markFailed: vi.fn(),
    disableIfFailingSince: vi.fn(),
  };
  const deliveries = {
    claim: vi.fn(async (busy: string[]) => {
      const index = waiting.findIndex((d) => !busy.includes(d.webhookId));

      return index < 0 ? null : waiting.splice(index, 1)[0];
    }),
    postpone: vi.fn(),
    delete: vi.fn(),
  };
  const added$ = new Subject<void>();
  const actorService = { findBan: vi.fn().mockResolvedValue(null) };
  const sender = { send: vi.fn().mockResolvedValue(null) };
  const dispatcher = new WebhookDispatcher(
    webhooks as unknown as WebhookRepository,
    deliveries as unknown as DeliveryRepository,
    { added$ } as unknown as WebhookOutbox,
    actorService as unknown as ActorService,
    {
      decrypt: (text: string) => text.replace('sealed ', ''),
    } as EncryptionService,
    sender as unknown as WebhookSender,
  );
  const start = async () => {
    dispatcher.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(1);
  };

  onTestFinished(() => dispatcher.beforeApplicationShutdown());

  return {
    start,
    dispatcher,
    webhooks,
    deliveries,
    added$,
    actorService,
    sender,
    waiting,
  };
};

describe('WebhookDispatcher', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => vi.useRealTimers());

  it('sends a waiting event and forgets it', async () => {
    const { start, sender, deliveries, webhooks } = await setup([
      buildDelivery(),
    ]);

    await start();

    expect(sender.send).toHaveBeenCalledWith({
      url: WEBHOOK.url,
      secret: 'whsec_x',
      eventId: 'event-1',
      body: '{}',
    });
    expect(deliveries.delete).toHaveBeenCalledWith('delivery-hook-1');
    expect(webhooks.markDelivered).toHaveBeenCalledWith('hook-1');
  });

  it('tries again later, a little longer each time', async () => {
    const { start, sender, deliveries, webhooks } = await setup([
      buildDelivery(2),
    ]);
    sender.send.mockResolvedValue({ reason: 'status', statusCode: 500 });

    await start();

    expect(webhooks.markFailed).toHaveBeenCalledWith('hook-1', {
      reason: 'status',
      statusCode: 500,
      failedAt: expect.any(Date),
    });
    const [id, date] = deliveries.postpone.mock.calls[0];
    expect(id).toBe('delivery-hook-1');
    expect(Math.round((date.getTime() - NOW.getTime()) / 1000)).toBe(120);
    expect(deliveries.delete).not.toHaveBeenCalled();
  });

  it('gives up after the last try', async () => {
    const { start, sender, deliveries } = await setup([buildDelivery(6)]);
    sender.send.mockResolvedValue({ reason: 'timeout', statusCode: null });

    await start();

    expect(deliveries.postpone).not.toHaveBeenCalled();
    expect(deliveries.delete).toHaveBeenCalledWith('delivery-hook-1');
  });

  it('turns a webhook off when nothing got through during all tries', async () => {
    const { start, sender, webhooks } = await setup([buildDelivery()]);
    sender.send.mockResolvedValue({ reason: 'status', statusCode: 500 });

    await start();
    const [id, since] = webhooks.disableIfFailingSince.mock.calls[0];

    expect(id).toBe('hook-1');
    expect(Math.round((NOW.getTime() - since.getTime()) / 1000)).toBe(
      30 + 120 + 600 + 3600 + 10800,
    );
  });

  it('lets a hanging webhook wait a minute, so others get their turn', async () => {
    const { start, sender } = await setup([
      buildDelivery(1, 'hanging'),
      buildDelivery(1, 'hanging'),
      buildDelivery(1, 'healthy'),
    ]);
    sender.send.mockResolvedValueOnce({ reason: 'timeout', statusCode: null });

    await start();
    await vi.advanceTimersByTimeAsync(50_000);

    expect(sender.send).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(11_000);

    expect(sender.send).toHaveBeenCalledTimes(3);
  });

  it('sends nothing for banned owners and webhooks that are gone', async () => {
    const { start, sender, deliveries, webhooks, actorService } = await setup([
      buildDelivery(1, 'hook-1'),
      buildDelivery(1, 'hook-2'),
      buildDelivery(1, 'hook-3'),
    ]);
    actorService.findBan.mockResolvedValue({ expiresAt: null });
    webhooks.findWithSecret
      .mockResolvedValueOnce(WEBHOOK)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...WEBHOOK, isActive: false });

    await start();

    expect(actorService.findBan).toHaveBeenCalledWith('bot-1', 'user-1');
    expect(sender.send).not.toHaveBeenCalled();
    expect(deliveries.delete).toHaveBeenCalledTimes(3);
  });

  it('keeps a slow webhook from holding up others', async () => {
    const { start, sender, waiting, added$ } = await setup([
      buildDelivery(1, 'slow'),
      buildDelivery(1, 'slow'),
    ]);
    let finish = () => undefined as void;
    sender.send.mockReturnValueOnce(
      new Promise((resolve) => (finish = () => resolve(null))),
    );

    await start();
    expect(sender.send).toHaveBeenCalledTimes(1);

    waiting.push(buildDelivery(1, 'fast'));
    added$.next();
    await vi.advanceTimersByTimeAsync(1);
    expect(sender.send).toHaveBeenCalledTimes(2);

    finish();
    await vi.advanceTimersByTimeAsync(1);
    expect(sender.send).toHaveBeenCalledTimes(3);
  });

  it('finishes what it started before shutting down', async () => {
    const { start, dispatcher, sender, deliveries } = await setup([
      buildDelivery(),
    ]);
    sender.send.mockReturnValue(
      new Promise((resolve) => setTimeout(() => resolve(null), 500)),
    );

    await start();
    const stopped = dispatcher.beforeApplicationShutdown();
    expect(deliveries.delete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(500);
    await stopped;

    expect(deliveries.delete).toHaveBeenCalledTimes(1);
  });
});
