import { ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelRepository,
  ReadPositionRepository,
} from '@chatjar/server/channels/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { ReadPositionService } from './read-position.service';

const VIEWER: Pick<ActorSession, 'actor' | 'isAdmin'> = {
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  isAdmin: false,
};
const OWN_ONLY = { actorIds: ['user-1'], includesAdmins: false };

const setup = () => {
  const readPositions = {
    find: vi.fn().mockResolvedValue({ 'channel-1': 4 }),
    create: vi.fn().mockResolvedValue({ 'channel-1': 7 }),
    advance: vi.fn().mockResolvedValue(true),
  };
  const channels = {
    findVisible: vi.fn().mockResolvedValue([
      { id: 'channel-1', type: 'room', lastSeq: 7 },
      { id: 'dm-1', type: 'dm', lastSeq: 3 },
    ]),
    findVisibleById: vi.fn().mockResolvedValue({ id: 'channel-1', lastSeq: 7 }),
  };
  const realtimeBus = { emit: vi.fn() };
  const service = new ReadPositionService(
    readPositions as unknown as ReadPositionRepository,
    channels as unknown as ChannelRepository,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
  );

  return { service, readPositions, channels, realtimeBus };
};

describe('ReadPositionService', () => {
  it('returns what was read before', async () => {
    const { service, readPositions } = setup();

    expect(await service.list(VIEWER)).toEqual({ 'channel-1': 4 });
    expect(readPositions.find).toHaveBeenCalledWith('user-1');
    expect(readPositions.create).not.toHaveBeenCalled();
  });

  it('counts every room as read the first time', async () => {
    const { service, readPositions, channels } = setup();
    readPositions.find.mockResolvedValue(null);

    expect(await service.list(VIEWER)).toEqual({ 'channel-1': 7 });
    expect(channels.findVisible).toHaveBeenCalledWith({
      actorId: 'user-1',
      isAdmin: false,
    });
    expect(readPositions.create).toHaveBeenCalledWith('user-1', {
      'channel-1': 7,
    });
  });

  it('tells all own devices what was read', async () => {
    const { service, readPositions, realtimeBus } = setup();

    await service.markRead(VIEWER, 'channel-1', 6);

    expect(readPositions.advance).toHaveBeenCalledWith(
      'user-1',
      'channel-1',
      6,
    );
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.read', channelId: 'channel-1', data: { seq: 6 } },
      OWN_ONLY,
    );
  });

  it('never reads past the last message', async () => {
    const { service, readPositions } = setup();

    await service.markRead(VIEWER, 'channel-1', 99);

    expect(readPositions.advance).toHaveBeenCalledWith(
      'user-1',
      'channel-1',
      7,
    );
  });

  it('stays quiet when it was already read this far', async () => {
    const { service, readPositions, realtimeBus } = setup();
    readPositions.advance.mockResolvedValue(false);

    await service.markRead(VIEWER, 'channel-1', 6);

    expect(realtimeBus.emit).not.toHaveBeenCalled();
  });

  it('reports a channel that is missing or hidden', async () => {
    const { service, readPositions, channels } = setup();
    channels.findVisibleById.mockResolvedValue(null);

    await expect(service.markRead(VIEWER, 'hidden', 1)).rejects.toMatchObject({
      status: 404,
      response: { errorKeys: [ChannelExceptionKeys.NotFound] },
    });
    expect(readPositions.advance).not.toHaveBeenCalled();
  });
});
