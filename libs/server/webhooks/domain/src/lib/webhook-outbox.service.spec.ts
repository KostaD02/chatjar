import { Logger } from '@nestjs/common';

import { EncryptionService } from '@chatjar/server/infra/core';

import { DeliveryRepository } from './delivery.repository';
import { WebhookOutbox } from './webhook-outbox.service';
import { WebhookRepository } from './webhook.repository';

const DRAFT = {
  type: 'user.joined' as const,
  channelId: null,
  data: { user: { kind: 'guest' as const, id: 'guest-1', name: 'calm-otter' } },
};
const ADMINS = { actorIds: [], includesAdmins: true };

const unseal = (text: string) => JSON.parse(text.replace(/^sealed /, ''));

const setup = () => {
  const webhooks = {
    findListeners: vi.fn().mockResolvedValue([{ id: 'hook-1' }]),
  };
  const deliveries = {
    create: vi.fn().mockResolvedValue(undefined),
    encryptPlain: vi.fn(),
  };
  const outbox = new WebhookOutbox(
    webhooks as unknown as WebhookRepository,
    deliveries as unknown as DeliveryRepository,
    {
      encrypt: (text: string) => `sealed ${text}`,
      encryptJson: (value: unknown) => `sealed ${JSON.stringify(value)}`,
    } as EncryptionService,
  );
  const onAdded = vi.fn();

  outbox.added$.subscribe(onAdded);

  return { outbox, webhooks, deliveries, onAdded };
};

describe('WebhookOutbox', () => {
  afterEach(() => vi.restoreAllMocks());

  it('encrypts events that were waiting before', async () => {
    const { outbox, deliveries } = setup();

    await outbox.onModuleInit();

    expect(deliveries.encryptPlain.mock.calls[0][0]('{}')).toBe('sealed {}');
  });

  it('saves an encrypted event for every webhook that listens', async () => {
    const { outbox, webhooks, deliveries, onAdded } = setup();

    await outbox.add(DRAFT, ADMINS);

    expect(webhooks.findListeners).toHaveBeenCalledWith(
      'user.joined',
      null,
      ADMINS,
    );
    const [ids, eventId, body] = deliveries.create.mock.calls[0];
    expect(ids).toEqual(['hook-1']);
    expect(body).toMatch(/^sealed /);
    expect(unseal(body)).toEqual({
      ...DRAFT,
      id: eventId,
      version: 1,
      occurredAt: expect.any(String),
    });
    expect(onAdded).toHaveBeenCalledTimes(1);
  });

  it('saves nothing when nobody listens', async () => {
    const { outbox, webhooks, deliveries } = setup();
    webhooks.findListeners.mockResolvedValue([]);

    await outbox.add(DRAFT, ADMINS);

    expect(deliveries.create).not.toHaveBeenCalled();
  });

  it('logs a failure instead of throwing', async () => {
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { outbox, deliveries, onAdded } = setup();
    deliveries.create.mockRejectedValue(new Error('offline'));

    await outbox.add(DRAFT, ADMINS);

    expect(log).toHaveBeenCalledTimes(1);
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('sends a test event to one webhook', async () => {
    const { outbox, deliveries } = setup();

    await outbox.ping('hook-2');

    const [ids, , body] = deliveries.create.mock.calls[0];
    expect(ids).toEqual(['hook-2']);
    expect(unseal(body)).toMatchObject({ type: 'ping', data: {} });
  });
});
