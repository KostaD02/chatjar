import { ActorRef, ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import {
  ChannelDocument,
  ChannelRepository,
} from '@chatjar/server/channels/domain';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { DmService } from './dm.service';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const LUKA: ActorRef = { kind: 'user', id: 'user-2', name: 'luka' };
const DM = {
  id: 'dm-1',
  type: 'dm',
  isRestricted: true,
  memberIds: [NINO.id, LUKA.id],
  blockedBy: [],
  openedBy: [NINO.id],
  hiddenBy: [] as string[],
  lastSeq: 0,
  createdAt: new Date('2026-01-01'),
};
const CHANNEL = {
  id: 'dm-1',
  type: 'dm',
  members: [NINO, LUKA],
  isBlocked: false,
  lastSeq: 0,
  lastMessageAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const setup = () => {
  const repository = {
    findBySlug: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(DM),
    markOpened: vi.fn(),
    setBlocked: vi.fn().mockResolvedValue({ ...DM, blockedBy: [NINO.id] }),
    hide: vi.fn().mockResolvedValue(true),
    unhide: vi.fn(),
  };
  const actorService = {
    findAccount: vi.fn().mockResolvedValue(LUKA),
    findAccounts: vi.fn().mockResolvedValue([NINO, LUKA]),
  };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const realtimeBus = { emit: vi.fn() };
  const webhookOutbox = { add: vi.fn() };
  const service = new DmService(
    repository as unknown as ChannelRepository,
    actorService as unknown as ActorService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
    webhookOutbox as unknown as WebhookOutbox,
  );

  return {
    service,
    repository,
    actorService,
    rateLimit,
    realtimeBus,
    webhookOutbox,
  };
};

describe('DmService', () => {
  describe('open', () => {
    it('starts a DM that only its author sees at first', async () => {
      const { service, repository, realtimeBus } = setup();

      expect(await service.open(NINO, { username: 'luka' })).toEqual(CHANNEL);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'dm',
          slug: 'dm:user-1:user-2',
          memberIds: [NINO.id, LUKA.id],
        }),
      );
      expect(realtimeBus.emit).toHaveBeenCalledWith(
        {
          type: 'channel.created',
          channelId: 'dm-1',
          data: { channel: CHANNEL },
        },
        { actorIds: [NINO.id], includesAdmins: false },
      );
    });

    it('finds the same DM from both sides', async () => {
      const { service, repository, actorService, realtimeBus } = setup();
      repository.findBySlug.mockResolvedValue(DM);
      actorService.findAccount.mockResolvedValue(NINO);

      await service.open(LUKA, { username: 'nino' });

      expect(repository.findBySlug).toHaveBeenCalledWith('dm:user-1:user-2');
      expect(repository.create).not.toHaveBeenCalled();
      expect(repository.markOpened).toHaveBeenCalledWith('dm-1', LUKA.id);
      expect(realtimeBus.emit).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'channel.created' }),
        { actorIds: [LUKA.id], includesAdmins: false },
      );
    });

    it('shows a hidden DM again', async () => {
      const { service, repository, realtimeBus } = setup();
      repository.findBySlug.mockResolvedValue({
        ...DM,
        lastSeq: 3,
        hiddenBy: [NINO.id],
      });

      await service.open(NINO, { username: 'luka' });

      expect(repository.markOpened).toHaveBeenCalledWith('dm-1', NINO.id);
      expect(realtimeBus.emit).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'channel.created' }),
        { actorIds: [NINO.id], includesAdmins: false },
      );
    });

    it.each([{ openedBy: [NINO.id, LUKA.id] }, { lastSeq: 1 }])(
      'announces nothing for a DM that is listed already (%j)',
      async (changes) => {
        const { service, repository, actorService, realtimeBus } = setup();
        repository.findBySlug.mockResolvedValue({ ...DM, ...changes });
        actorService.findAccount.mockResolvedValue(NINO);

        await service.open(LUKA, { username: 'nino' });

        expect(repository.markOpened).not.toHaveBeenCalled();
        expect(realtimeBus.emit).not.toHaveBeenCalled();
      },
    );

    it('survives both people opening it at once', async () => {
      const { service, repository } = setup();
      repository.findBySlug.mockResolvedValueOnce(null).mockResolvedValue(DM);
      repository.create.mockResolvedValue(null);

      expect(await service.open(NINO, { username: 'luka' })).toEqual(CHANNEL);
    });

    it.each(['guest', 'bot'] as const)('is not for a %s', async (kind) => {
      const { service, repository } = setup();

      await expect(
        service.open({ ...NINO, kind }, { username: 'luka' }),
      ).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [ChannelExceptionKeys.NeedsAccount] },
      });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it.each([
      [null, 404, ChannelExceptionKeys.UserNotFound],
      [NINO, 400, ChannelExceptionKeys.OwnDm],
    ])('refuses %j', async (peer, status, errorKey) => {
      const { service, actorService } = setup();
      actorService.findAccount.mockResolvedValue(peer);

      await expect(
        service.open(NINO, { username: 'someone' }),
      ).rejects.toMatchObject({ status, response: { errorKeys: [errorKey] } });
    });

    it('limits how many someone can start', async () => {
      const { service, repository, rateLimit } = setup();
      rateLimit.consume.mockResolvedValue(false);

      await expect(
        service.open(NINO, { username: 'luka' }),
      ).rejects.toMatchObject({ status: 429 });
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  it('tells only the person who blocked', async () => {
    const { service, realtimeBus } = setup();

    await service.setBlocked(NINO, 'dm-1', true);

    expect(realtimeBus.emit).toHaveBeenCalledWith(
      {
        type: 'channel.updated',
        channelId: 'dm-1',
        data: { channel: { ...CHANNEL, isBlocked: true } },
      },
      { actorIds: [NINO.id], includesAdmins: false },
    );
  });

  it('cannot block anything but an own DM', async () => {
    const { service, repository } = setup();
    repository.setBlocked.mockResolvedValue(null);

    await expect(
      service.setBlocked(NINO, 'channel-1', true),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('hides a DM on all own devices', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.hide(NINO, 'dm-1');

    expect(repository.hide).toHaveBeenCalledWith('dm-1', NINO.id);
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.deleted', channelId: 'dm-1', data: {} },
      { actorIds: [NINO.id], includesAdmins: false },
    );
  });

  it('cannot hide anything but an own DM', async () => {
    const { service, repository, realtimeBus } = setup();
    repository.hide.mockResolvedValue(false);

    await expect(service.hide(NINO, 'channel-1')).rejects.toMatchObject({
      status: 404,
      response: { errorKeys: [ChannelExceptionKeys.NotFound] },
    });
    expect(realtimeBus.emit).not.toHaveBeenCalled();
  });

  it('brings a hidden DM back only for whoever hid it', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.unhide({
      ...DM,
      hiddenBy: [NINO.id],
    } as unknown as ChannelDocument);

    expect(repository.unhide).toHaveBeenCalledWith('dm-1');
    expect(realtimeBus.emit).toHaveBeenCalledOnce();
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      {
        type: 'channel.created',
        channelId: 'dm-1',
        data: { channel: CHANNEL },
      },
      { actorIds: [NINO.id], includesAdmins: false },
    );
  });

  it('announces a DM to both people, never to admins', async () => {
    const { service, realtimeBus, webhookOutbox } = setup();
    const audience = { actorIds: [NINO.id, LUKA.id], includesAdmins: false };

    await service.announce(DM as unknown as ChannelDocument);

    expect(realtimeBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'channel.created' }),
      audience,
    );
    expect(webhookOutbox.add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'dm.opened' }),
      audience,
    );
  });

  it('hides an empty DM from the other person until they open it', async () => {
    const { service } = setup();
    const empty = DM as unknown as ChannelDocument;
    const used = {
      ...DM,
      lastSeq: 1,
      lastMessageAt: new Date('2026-01-02'),
      blockedBy: [NINO.id],
    } as unknown as ChannelDocument;

    expect(await service.toChannels([empty], NINO.id)).toEqual([CHANNEL]);
    expect(await service.toChannels([empty], LUKA.id)).toEqual([]);
    expect(
      await service.toChannels(
        [{ ...empty, openedBy: [LUKA.id] } as ChannelDocument],
        LUKA.id,
      ),
    ).toEqual([CHANNEL]);
    expect(await service.toChannels([used], LUKA.id)).toEqual([
      {
        ...CHANNEL,
        lastSeq: 1,
        lastMessageAt: '2026-01-02T00:00:00.000Z',
      },
    ]);
  });

  it('leaves out a DM someone hid', async () => {
    const { service } = setup();
    const hidden = {
      ...DM,
      lastSeq: 2,
      hiddenBy: [NINO.id],
    } as unknown as ChannelDocument;

    expect(await service.toChannels([hidden], NINO.id)).toEqual([]);
    expect(await service.toChannels([hidden], LUKA.id)).toHaveLength(1);
  });
});
