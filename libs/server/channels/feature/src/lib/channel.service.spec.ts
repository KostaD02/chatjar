import { ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ChannelRepository } from '@chatjar/server/channels/domain';
import { MessageRepository } from '@chatjar/server/messages/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { ChannelService } from './channel.service';

const MAIN = {
  id: 'channel-1',
  type: 'room',
  slug: 'main',
  name: 'Main',
  isMain: true,
  lastSeq: 7,
};
const RANDOM = { ...MAIN, id: 'channel-2', slug: 'random', isMain: false };

const toDocument = (channel: object) => ({
  ...channel,
  createdAt: new Date('2026-01-01'),
});
const toChannel = (channel: object) => ({
  ...channel,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const setup = () => {
  const repository = {
    createIfMissing: vi.fn(),
    findAll: vi.fn().mockResolvedValue([toDocument(MAIN)]),
    findById: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    create: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    rename: vi.fn().mockResolvedValue(toDocument(RANDOM)),
    delete: vi.fn(),
    exists: vi.fn().mockResolvedValue(true),
    takeNextSeq: vi.fn().mockResolvedValue(8),
  };
  const messages = { deleteByChannel: vi.fn() };
  const realtimeBus = { emit: vi.fn() };
  const service = new ChannelService(
    repository as unknown as ChannelRepository,
    messages as unknown as MessageRepository,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
  );

  return { service, repository, messages, realtimeBus };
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

  it('lists channels', async () => {
    const { service } = setup();

    expect(await service.list()).toEqual([toChannel(MAIN)]);
  });

  it('creates a channel and tells everyone', async () => {
    const { service, repository, realtimeBus } = setup();
    const channel = toChannel(RANDOM);

    expect(await service.create({ name: 'Random' })).toEqual(channel);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'random', isMain: false, lastSeq: 0 }),
    );
    expect(realtimeBus.emit).toHaveBeenCalledWith({
      type: 'channel.created',
      channelId: RANDOM.id,
      data: { channel },
    });
  });

  it('gives a renamed channel a new slug', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.rename(RANDOM.id, { name: 'Off topic' });

    expect(repository.rename).toHaveBeenCalledWith(
      RANDOM.id,
      'Off topic',
      'off-topic',
    );
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'channel.updated' }),
    );
  });

  it('keeps the slug when the main channel is renamed', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(toDocument(MAIN));

    await service.rename(MAIN.id, { name: 'Lobby' });

    expect(repository.rename).toHaveBeenCalledWith(MAIN.id, 'Lobby', 'main');
  });

  it('refuses a name that is taken', async () => {
    const { service, repository, realtimeBus } = setup();
    repository.create.mockResolvedValue(null);
    repository.rename.mockResolvedValue(null);
    const taken = {
      status: 409,
      response: { errorKeys: [ChannelExceptionKeys.NameTaken] },
    };

    await expect(service.create({ name: 'Main' })).rejects.toMatchObject(taken);
    await expect(
      service.rename(RANDOM.id, { name: 'Main' }),
    ).rejects.toMatchObject(taken);
    expect(realtimeBus.emit).not.toHaveBeenCalled();
  });

  it('deletes a channel with its messages', async () => {
    const { service, repository, messages, realtimeBus } = setup();

    await service.delete(RANDOM.id);

    expect(repository.delete).toHaveBeenCalledWith(RANDOM.id);
    expect(messages.deleteByChannel).toHaveBeenCalledWith(RANDOM.id);
    expect(realtimeBus.emit).toHaveBeenCalledWith({
      type: 'channel.deleted',
      channelId: RANDOM.id,
      data: {},
    });
  });

  it('never deletes the main channel', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(toDocument(MAIN));

    await expect(service.delete(MAIN.id)).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [ChannelExceptionKeys.MainChannel] },
    });
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('returns the next sequence number', async () => {
    const { service } = setup();

    expect(await service.takeNextSeq('channel-1')).toBe(8);
  });

  it('reports a missing channel', async () => {
    const { service, repository } = setup();
    repository.exists.mockResolvedValue(false);
    repository.takeNextSeq.mockResolvedValue(null);
    repository.findById.mockResolvedValue(null);

    await expect(service.assertExists('nope')).rejects.toMatchObject(NOT_FOUND);
    await expect(service.takeNextSeq('nope')).rejects.toMatchObject(NOT_FOUND);
    await expect(service.delete('nope')).rejects.toMatchObject(NOT_FOUND);
  });
});
