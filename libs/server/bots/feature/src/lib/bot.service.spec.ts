import { ApiScope, BotExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { LockService } from '@chatjar/server/infra/data-access';

import { BotRepository } from '@chatjar/server/bots/domain';
import { hashToken } from '@chatjar/server/identity/core';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookRepository } from '@chatjar/server/webhooks/domain';

import { BotService } from './bot.service';

const DRAFT = { name: 'echo_bot', scopes: ['messages:read'] as ApiScope[] };
const DOCUMENT = {
  ...DRAFT,
  id: 'bot-1',
  ownerId: 'user-1',
  lastUsedAt: null,
  createdAt: new Date('2026-01-01'),
};
const BOT = {
  ...DRAFT,
  id: 'bot-1',
  lastUsedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const setup = () => {
  const repository = {
    findByOwner: vi.fn().mockResolvedValue([DOCUMENT]),
    findById: vi.fn().mockResolvedValue(DOCUMENT),
    create: vi.fn().mockResolvedValue(DOCUMENT),
    replaceKey: vi.fn().mockResolvedValue(true),
    updateScopes: vi.fn().mockResolvedValue(DOCUMENT),
    delete: vi.fn().mockResolvedValue(true),
  };
  const actor = { kind: 'user', id: 'user-1', name: 'nino' };
  const actorService = { find: vi.fn().mockResolvedValue({ actor }) };
  const realtimeBus = { disconnect: vi.fn(), refresh: vi.fn() };
  const webhooks = {
    deleteByActor: vi.fn(),
    findByOwner: vi.fn().mockResolvedValue([]),
  };
  const service = new BotService(
    repository as unknown as BotRepository,
    actorService as unknown as ActorService,
    new ExceptionService(),
    {
      run: (_: string, task: () => Promise<unknown>) => task(),
    } as unknown as LockService,
    realtimeBus as unknown as RealtimeBus,
    webhooks as unknown as WebhookRepository,
  );

  return { service, repository, actor, realtimeBus, webhooks };
};

describe('BotService', () => {
  it('lists bots without their owner', async () => {
    expect(await setup().service.list('user-1')).toEqual([BOT]);
  });

  it('shows the key once and stores only its hash', async () => {
    const { service, repository } = setup();

    const { bot, apiKey } = await service.create('user-1', DRAFT);

    expect(bot).toEqual(BOT);
    expect(apiKey).toMatch(/^cj_[\w-]{43}$/);
    expect(repository.create).toHaveBeenCalledWith({
      ...DRAFT,
      ownerId: 'user-1',
      keyHash: hashToken(apiKey),
    });
  });

  it('refuses a taken name', async () => {
    const { service, repository } = setup();
    repository.create.mockResolvedValue(null);

    await expect(service.create('user-1', DRAFT)).rejects.toMatchObject({
      status: 409,
      response: { errorKeys: [BotExceptionKeys.NameTaken] },
    });
  });

  it('limits how many bots one person has', async () => {
    const { service, repository } = setup();
    repository.findByOwner.mockResolvedValue(Array(5).fill(DOCUMENT));

    await expect(service.create('user-1', DRAFT)).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [BotExceptionKeys.TooMany] },
    });
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('changes the scopes and keeps the bot connected', async () => {
    const { service, repository, realtimeBus } = setup();
    const { scopes } = DRAFT;

    expect(await service.update('user-1', 'bot-1', { scopes })).toEqual(BOT);
    expect(repository.updateScopes).toHaveBeenCalledWith(
      'bot-1',
      'user-1',
      scopes,
    );
    expect(realtimeBus.refresh).toHaveBeenCalledWith(['bot-1']);
    expect(realtimeBus.disconnect).not.toHaveBeenCalled();
  });

  it('keeps a scope that a webhook of the bot needs', async () => {
    const { service, repository, webhooks } = setup();
    const update = { scopes: ['messages:write'] as ApiScope[] };
    webhooks.findByOwner.mockResolvedValue([
      { actorId: 'bot-1', events: ['message.created'] },
    ]);

    await expect(
      service.update('user-1', 'bot-1', update),
    ).rejects.toMatchObject({
      status: 409,
      response: { errorKeys: [BotExceptionKeys.ScopeInUse] },
    });
    expect(repository.updateScopes).not.toHaveBeenCalled();

    await service.update('user-1', 'bot-2', update);

    expect(repository.updateScopes).toHaveBeenCalledOnce();
  });

  it('disconnects the bot when its key is replaced', async () => {
    const { service, repository, realtimeBus } = setup();

    const { apiKey } = await service.replaceKey('user-1', 'bot-1');

    expect(repository.replaceKey).toHaveBeenCalledWith(
      'bot-1',
      'user-1',
      hashToken(apiKey),
    );
    expect(realtimeBus.disconnect).toHaveBeenCalledWith(['bot-1']);
  });

  it('disconnects a deleted bot and removes its webhooks', async () => {
    const { service, realtimeBus, webhooks } = setup();

    await service.delete('user-1', 'bot-1');

    expect(webhooks.deleteByActor).toHaveBeenCalledWith('bot-1');
    expect(realtimeBus.disconnect).toHaveBeenCalledWith(['bot-1']);
  });

  it('changes nothing on bots of others', async () => {
    const { service, repository, realtimeBus } = setup();
    repository.replaceKey.mockResolvedValue(false);
    repository.delete.mockResolvedValue(false);
    repository.updateScopes.mockResolvedValue(null);

    await expect(service.replaceKey('user-2', 'bot-1')).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.delete('user-2', 'bot-1')).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      service.update('user-2', 'bot-1', DRAFT),
    ).rejects.toMatchObject({ status: 404 });
    expect(realtimeBus.disconnect).not.toHaveBeenCalled();
    expect(realtimeBus.refresh).not.toHaveBeenCalled();
  });

  it('finds the owner', async () => {
    const { service, actor } = setup();

    expect(await service.findOwner('bot-1')).toEqual(actor);
  });
});
