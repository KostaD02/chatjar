import { ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelRepository,
  ReadPositionRepository,
} from '@chatjar/server/channels/domain';
import { FileRepository } from '@chatjar/server/files/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageRepository } from '@chatjar/server/messages/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { ChannelService } from './channel.service';
import { DmService } from './dm.service';

const MAIN = {
  id: 'channel-1',
  type: 'room',
  slug: 'main',
  name: 'Main',
  isMain: true,
  isRestricted: false,
  lastSeq: 7,
};
const VIEWER: Pick<ActorSession, 'actor' | 'isAdmin'> = {
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  isAdmin: false,
};
const RANDOM = { ...MAIN, id: 'channel-2', slug: 'random', isMain: false };

const toDocument = (channel: object) => ({
  hiddenBy: [],
  blockedBy: [],
  ...channel,
  createdAt: new Date('2026-01-01'),
});
const toChannel = (channel: object) => ({
  ...channel,
  lastMessageAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const setup = () => {
  const repository = {
    createIfMissing: vi.fn(),
    findVisible: vi.fn().mockResolvedValue([toDocument(MAIN)]),
    findById: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    findRoom: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    create: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    update: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    delete: vi.fn(),
    isVisible: vi.fn().mockResolvedValue(true),
    findVisibleById: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    takeNextSeq: vi
      .fn()
      .mockResolvedValue({ ...toDocument(RANDOM), lastSeq: 8 }),
  };
  const messages = { deleteByChannel: vi.fn() };
  const files = { deleteByChannel: vi.fn() };
  const readPositions = { advanceFrom: vi.fn(), forgetChannel: vi.fn() };
  const dmService = {
    announce: vi.fn(),
    unhide: vi.fn(),
    toChannels: vi.fn().mockResolvedValue([toChannel(MAIN)]),
  };
  const realtimeBus = { emit: vi.fn(), emitToOthers: vi.fn() };
  const service = new ChannelService(
    repository as unknown as ChannelRepository,
    messages as unknown as MessageRepository,
    files as unknown as FileRepository,
    readPositions as unknown as ReadPositionRepository,
    dmService as unknown as DmService,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
  );

  return {
    service,
    repository,
    messages,
    files,
    readPositions,
    dmService,
    realtimeBus,
  };
};

const NOT_FOUND = {
  status: 404,
  response: { errorKeys: [ChannelExceptionKeys.NotFound] },
};

describe('ChannelService', () => {
  it('creates the main channel on start', async () => {
    const { service, repository } = setup();

    await service.onModuleInit();

    expect(repository.createIfMissing).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'main', isMain: true, lastSeq: 0 }),
    );
  });

  it('lists the channels someone can see', async () => {
    const { service, repository } = setup();

    expect(await service.list(VIEWER)).toEqual([toChannel(MAIN)]);
    expect(repository.findVisible).toHaveBeenCalledWith({
      actorId: 'user-1',
      isAdmin: false,
    });
  });

  it('creates a channel and tells everyone', async () => {
    const { service, repository, realtimeBus } = setup();
    const channel = toChannel(RANDOM);

    expect(
      await service.create({ name: 'Random', isRestricted: false }),
    ).toEqual(channel);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'random', isMain: false, lastSeq: 0 }),
    );
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.created', channelId: RANDOM.id, data: { channel } },
      null,
    );
  });

  it('gives a renamed channel a new slug', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.update(RANDOM.id, { name: 'Off topic' });

    expect(repository.update).toHaveBeenCalledWith(RANDOM.id, {
      name: 'Off topic',
      slug: 'off-topic',
    });
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'channel.updated' }),
      null,
    );
  });

  it('keeps the slug when the main channel is renamed', async () => {
    const { service, repository } = setup();
    repository.findRoom.mockResolvedValue(toDocument(MAIN));

    await service.update(MAIN.id, { name: 'Lobby' });

    expect(repository.update).toHaveBeenCalledWith(MAIN.id, {
      name: 'Lobby',
      slug: 'main',
    });
  });

  it('makes a channel members-only for everyone else', async () => {
    const { service, repository, realtimeBus } = setup();
    const team = { ...RANDOM, isRestricted: true, memberIds: ['user-1'] };
    const insiders = { actorIds: ['user-1'], includesAdmins: true };
    repository.findRoom.mockResolvedValue(
      toDocument({ ...team, isRestricted: false }),
    );
    repository.update.mockResolvedValue(toDocument(team));

    const channel = await service.update(RANDOM.id, {
      name: 'Random',
      isRestricted: true,
    });

    expect(repository.update).toHaveBeenCalledWith(RANDOM.id, {
      name: 'Random',
      slug: 'random',
      isRestricted: true,
    });
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.updated', channelId: RANDOM.id, data: { channel } },
      insiders,
    );
    expect(realtimeBus.emitToOthers).toHaveBeenCalledWith(
      { type: 'channel.deleted', channelId: RANDOM.id, data: {} },
      insiders,
    );
  });

  it('shows a channel that opens to everyone else', async () => {
    const { service, repository, realtimeBus } = setup();
    const team = { ...RANDOM, isRestricted: true, memberIds: ['user-1'] };
    repository.findRoom.mockResolvedValue(toDocument(team));
    repository.update.mockResolvedValue(
      toDocument({ ...team, isRestricted: false }),
    );

    const channel = await service.update(RANDOM.id, {
      name: 'Random',
      isRestricted: false,
    });

    expect(realtimeBus.emitToOthers).toHaveBeenCalledWith(
      { type: 'channel.created', channelId: RANDOM.id, data: { channel } },
      { actorIds: ['user-1'], includesAdmins: true },
    );
  });

  it('keeps the main channel open', async () => {
    const { service, repository, realtimeBus } = setup();
    repository.findRoom.mockResolvedValue(toDocument(MAIN));

    await expect(
      service.update(MAIN.id, { name: 'Main', isRestricted: true }),
    ).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [ChannelExceptionKeys.MainChannel] },
    });
    expect(repository.update).not.toHaveBeenCalled();

    await service.update(MAIN.id, { name: 'Main', isRestricted: false });

    expect(realtimeBus.emitToOthers).not.toHaveBeenCalled();
  });

  it('refuses a name that is taken', async () => {
    const { service, repository, realtimeBus } = setup();
    repository.create.mockResolvedValue(null);
    repository.update.mockResolvedValue(null);
    const taken = {
      status: 409,
      response: { errorKeys: [ChannelExceptionKeys.NameTaken] },
    };

    await expect(service.create(MAIN)).rejects.toMatchObject(taken);
    await expect(
      service.update(RANDOM.id, { name: 'Main' }),
    ).rejects.toMatchObject(taken);
    expect(realtimeBus.emit).not.toHaveBeenCalled();
  });

  it('deletes a channel with its messages', async () => {
    const { service, repository, messages, files, readPositions, realtimeBus } =
      setup();

    await service.delete(RANDOM.id);

    expect(repository.delete).toHaveBeenCalledWith(RANDOM.id);
    expect(messages.deleteByChannel).toHaveBeenCalledWith(RANDOM.id);
    expect(files.deleteByChannel).toHaveBeenCalledWith(RANDOM.id);
    expect(readPositions.forgetChannel).toHaveBeenCalledWith(RANDOM.id);
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.deleted', channelId: RANDOM.id, data: {} },
      null,
    );
  });

  it('never deletes the main channel', async () => {
    const { service, repository } = setup();
    repository.findRoom.mockResolvedValue(toDocument(MAIN));

    await expect(service.delete(MAIN.id)).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [ChannelExceptionKeys.MainChannel] },
    });
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('tells only members and admins about a restricted channel', async () => {
    const { service, repository, realtimeBus } = setup();
    const team = { ...RANDOM, isRestricted: true, memberIds: ['user-1'] };
    const audience = { actorIds: ['user-1'], includesAdmins: true };
    repository.findById.mockResolvedValue(toDocument(team));
    repository.findRoom.mockResolvedValue(toDocument(team));
    repository.takeNextSeq.mockResolvedValue(toDocument(team));

    await service.delete(RANDOM.id);

    expect(realtimeBus.emit).toHaveBeenCalledWith(expect.anything(), audience);
    expect(await service.findAudience(RANDOM.id)).toEqual(audience);
    expect(await service.takeNextSeq(RANDOM.id, VIEWER)).toEqual({
      seq: 7,
      audience,
    });
  });

  it('returns the next sequence number', async () => {
    const { service } = setup();

    expect(await service.takeNextSeq(RANDOM.id, VIEWER)).toEqual({
      seq: 8,
      audience: null,
    });
  });

  it('brings a hidden DM back with its next message', async () => {
    const { service, repository, dmService } = setup();
    const hidden = toDocument({
      ...RANDOM,
      type: 'dm',
      lastSeq: 4,
      hiddenBy: ['user-2'],
    });
    repository.takeNextSeq.mockResolvedValueOnce(hidden);

    await service.takeNextSeq('dm-1', VIEWER);
    await service.takeNextSeq(RANDOM.id, VIEWER);

    expect(dmService.unhide).toHaveBeenCalledOnce();
    expect(dmService.unhide).toHaveBeenCalledWith(hidden);
  });

  it('counts the own message as read', async () => {
    const { service, readPositions } = setup();

    await service.takeNextSeq(RANDOM.id, VIEWER);

    expect(readPositions.advanceFrom).toHaveBeenCalledWith(
      'user-1',
      RANDOM.id,
      8,
    );
  });

  it.each([
    [1, 1],
    [2, 0],
  ])('announces a DM with message %i only', async (lastSeq, times) => {
    const { service, repository, dmService } = setup();
    repository.takeNextSeq.mockResolvedValue(
      toDocument({ ...RANDOM, type: 'dm', lastSeq }),
    );

    await service.takeNextSeq('dm-1', VIEWER);

    expect(dmService.announce).toHaveBeenCalledTimes(times);
  });

  it('refuses messages when someone blocked the other', async () => {
    const { service, repository } = setup();
    repository.takeNextSeq.mockResolvedValue(null);

    await expect(service.takeNextSeq('dm-1', VIEWER)).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [ChannelExceptionKeys.Blocked] },
    });
  });

  it('finds who reads a channel only if the viewer can write in it', async () => {
    const { service, repository } = setup();

    expect(await service.findWritable(RANDOM.id, VIEWER)).toBeNull();

    repository.findVisibleById.mockResolvedValue({
      ...toDocument(RANDOM),
      blockedBy: ['user-2'],
    });

    await expect(service.findWritable('dm-1', VIEWER)).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [ChannelExceptionKeys.Blocked] },
    });

    repository.findVisibleById.mockResolvedValue(null);

    await expect(service.findWritable('dm-1', VIEWER)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('reports a channel that is missing or hidden', async () => {
    const { service, repository } = setup();
    repository.isVisible.mockResolvedValue(false);
    repository.takeNextSeq.mockResolvedValue(null);
    repository.findRoom.mockResolvedValue(null);

    await expect(service.assertVisible('nope', VIEWER)).rejects.toMatchObject(
      NOT_FOUND,
    );
    await expect(service.takeNextSeq('nope', VIEWER)).rejects.toMatchObject(
      NOT_FOUND,
    );
    await expect(service.delete('nope')).rejects.toMatchObject(NOT_FOUND);
  });
});
