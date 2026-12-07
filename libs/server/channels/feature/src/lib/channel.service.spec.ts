import { ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ChannelRepository } from '@chatjar/server/channels/domain';

import { ChannelService } from './channel.service';

const MAIN = {
  id: 'channel-1',
  type: 'room',
  slug: 'main',
  name: 'Main',
  isMain: true,
};

const setup = () => {
  const repository = {
    createIfMissing: vi.fn(),
    findAll: vi
      .fn()
      .mockResolvedValue([
        { ...MAIN, lastSeq: 7, createdAt: new Date('2026-01-01') },
      ]),
    exists: vi.fn().mockResolvedValue(true),
    takeNextSeq: vi.fn().mockResolvedValue(8),
  };
  const service = new ChannelService(
    repository as unknown as ChannelRepository,
    new ExceptionService(),
  );

  return { service, repository };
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

  it('lists channels without internal fields', async () => {
    const { service } = setup();

    expect(await service.list()).toEqual([
      { ...MAIN, createdAt: '2026-01-01T00:00:00.000Z' },
    ]);
  });

  it('returns the next sequence number', async () => {
    const { service } = setup();

    expect(await service.takeNextSeq('channel-1')).toBe(8);
  });

  it('reports a missing channel', async () => {
    const { service, repository } = setup();
    repository.exists.mockResolvedValue(false);
    repository.takeNextSeq.mockResolvedValue(null);

    await expect(service.assertExists('nope')).rejects.toMatchObject(NOT_FOUND);
    await expect(service.takeNextSeq('nope')).rejects.toMatchObject(NOT_FOUND);
  });
});
