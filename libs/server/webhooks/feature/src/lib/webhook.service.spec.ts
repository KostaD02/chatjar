import {
  ApiScope,
  BotExceptionKeys,
  ChannelExceptionKeys,
  WebhookDraft,
  WebhookExceptionKeys,
} from '@chatjar/infra';

import {
  EncryptionService,
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import {
  LockService,
  RateLimitService,
} from '@chatjar/server/infra/data-access';

import { BotRepository } from '@chatjar/server/bots/domain';
import { ChannelService } from '@chatjar/server/channels/feature';
import { ActorService, ActorSession } from '@chatjar/server/identity/feature';
import {
  NewWebhook,
  WebhookOutbox,
  WebhookRepository,
} from '@chatjar/server/webhooks/domain';

import { AddressPolicy } from './address-policy.service';
import { WebhookService } from './webhook.service';

const NINO: ActorSession = {
  id: 'session-1',
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  isAdmin: false,
};
const DRAFT: WebhookDraft = {
  url: 'https://example.com/hook',
  events: ['message.created'],
  channelIds: ['channel-1'],
  botId: null,
};
const STORED = {
  id: 'hook-1',
  isActive: true,
  lastDeliveredAt: null,
  lastFailure: null,
  createdAt: new Date('2026-01-01'),
};

const setup = () => {
  const repository = {
    findByOwner: vi.fn().mockResolvedValue([]),
    create: vi.fn(async (webhook: NewWebhook) => ({ ...STORED, ...webhook })),
    exists: vi.fn().mockResolvedValue(true),
    enable: vi.fn().mockResolvedValue(true),
    delete: vi.fn().mockResolvedValue(true),
  };
  const outbox = { ping: vi.fn() };
  const bot = {
    id: 'bot-1',
    name: 'echo_bot',
    ownerId: 'user-1',
    scopes: ['messages:read'] as ApiScope[],
  };
  const actorService = {
    findAccounts: vi.fn().mockResolvedValue([NINO.actor]),
  };
  const channelService = { assertVisible: vi.fn() };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const service = new WebhookService(
    repository as unknown as WebhookRepository,
    outbox as unknown as WebhookOutbox,
    { findById: async () => bot } as unknown as BotRepository,
    actorService as unknown as ActorService,
    channelService as unknown as ChannelService,
    new AddressPolicy({
      get: () => 'my-bot',
    } as unknown as EnvironmentService),
    { encrypt: (text: string) => `sealed ${text}` } as EncryptionService,
    {
      run: (_: string, task: () => Promise<unknown>) => task(),
    } as unknown as LockService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
  );
  const create = (draft: Partial<WebhookDraft>, isAdmin = false) =>
    service.create({ ...NINO, isAdmin }, { ...DRAFT, ...draft });

  return {
    service,
    create,
    repository,
    outbox,
    bot,
    actorService,
    channelService,
    rateLimit,
  };
};

const failure = (status: number, errorKey: string) => ({
  status,
  response: { errorKeys: [errorKey] },
});

describe('WebhookService', () => {
  it('shows the secret once and only stores it encrypted', async () => {
    const { create, repository } = setup();

    const { webhook, secret } = await create({});

    expect(secret).toMatch(/^whsec_/);
    expect(repository.create).toHaveBeenCalledWith({
      ownerId: 'user-1',
      actorId: 'user-1',
      isAdmin: false,
      url: DRAFT.url,
      encryptedSecret: `sealed ${secret}`,
      events: DRAFT.events,
      channelIds: DRAFT.channelIds,
    });
    expect(webhook).toMatchObject({ id: 'hook-1', actor: NINO.actor });
    expect(JSON.stringify(webhook)).not.toContain('sealed');
  });

  it.each([
    'example.com',
    'ftp://example.com/',
    'http://example.com/hook',
    'https://nino:secret@example.com/',
  ])('refuses %s', async (url) => {
    await expect(setup().create({ url })).rejects.toMatchObject(
      failure(400, WebhookExceptionKeys.InvalidUrl),
    );
  });

  it('only allows private addresses that the server trusts', async () => {
    const { create } = setup();

    await expect(create({ url: 'https://10.0.0.1/' })).rejects.toMatchObject(
      failure(400, WebhookExceptionKeys.PrivateAddress),
    );
    await expect(create({ url: 'http://my-bot:8080/' })).resolves.toBeDefined();
  });

  it('only tells admins who joins', async () => {
    const { create, repository } = setup();
    const draft: Partial<WebhookDraft> = { events: ['user.joined'] };
    const refusal = failure(403, WebhookExceptionKeys.AdminsOnly);

    await expect(create(draft)).rejects.toMatchObject(refusal);
    await expect(
      create({ ...draft, botId: 'bot-1' }, true),
    ).rejects.toMatchObject(refusal);

    await create(draft, true);

    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  it('refuses channels its owner cannot see', async () => {
    const { create, channelService, repository } = setup();
    channelService.assertVisible.mockRejectedValue(
      new Error(ChannelExceptionKeys.NotFound),
    );

    await expect(create({})).rejects.toThrow(ChannelExceptionKeys.NotFound);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('sees what the bot sees when it belongs to a bot', async () => {
    const { create, channelService, repository } = setup();

    await create({ botId: 'bot-1' }, true);

    expect(channelService.assertVisible).toHaveBeenCalledWith('channel-1', {
      actor: { kind: 'bot', id: 'bot-1', name: 'echo_bot' },
      isAdmin: false,
    });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: 'user-1',
        actorId: 'bot-1',
        isAdmin: false,
      }),
    );
  });

  it('refuses bots of others and events outside of a bot scope', async () => {
    const { create, bot } = setup();

    await expect(
      create({ botId: 'bot-1', events: ['dm.opened'] }),
    ).rejects.toMatchObject(failure(403, BotExceptionKeys.MissingScope));

    bot.ownerId = 'user-2';

    await expect(create({ botId: 'bot-1' })).rejects.toMatchObject(
      failure(404, BotExceptionKeys.NotFound),
    );
  });

  it('limits how many webhooks one person has', async () => {
    const { create, repository } = setup();
    repository.findByOwner.mockResolvedValue(Array(5).fill(STORED));

    await expect(create({})).rejects.toMatchObject(
      failure(403, WebhookExceptionKeys.TooMany),
    );
  });

  it('tells how the last try went', async () => {
    const { service, repository } = setup();
    repository.findByOwner.mockResolvedValue([
      {
        ...STORED,
        ...DRAFT,
        actorId: 'user-1',
        lastFailure: { reason: 'timeout', failedAt: new Date('2026-01-02') },
      },
    ]);

    expect(await service.list('user-1')).toEqual([
      expect.objectContaining({
        actor: NINO.actor,
        lastFailure: {
          reason: 'timeout',
          statusCode: null,
          failedAt: '2026-01-02T00:00:00.000Z',
        },
      }),
    ]);
  });

  it('sends a limited number of tests', async () => {
    const { service, outbox, rateLimit } = setup();

    await service.test('user-1', 'hook-1');
    expect(outbox.ping).toHaveBeenCalledWith('hook-1');

    rateLimit.consume.mockResolvedValue(false);

    await expect(service.test('user-1', 'hook-1')).rejects.toMatchObject({
      status: 429,
    });
    expect(outbox.ping).toHaveBeenCalledTimes(1);
  });

  it('changes nothing on webhooks of others', async () => {
    const { service, repository, outbox } = setup();
    repository.exists.mockResolvedValue(false);
    repository.enable.mockResolvedValue(false);
    repository.delete.mockResolvedValue(false);
    const refusal = failure(404, WebhookExceptionKeys.NotFound);

    await expect(service.test('user-2', 'hook-1')).rejects.toMatchObject(
      refusal,
    );
    await expect(service.enable('user-2', 'hook-1')).rejects.toMatchObject(
      refusal,
    );
    await expect(service.delete('user-2', 'hook-1')).rejects.toMatchObject(
      refusal,
    );
    expect(outbox.ping).not.toHaveBeenCalled();
  });
});
