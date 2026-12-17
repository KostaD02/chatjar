import { ActorRef, ChannelExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ChannelRepository } from '@chatjar/server/channels/domain';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { MemberService } from './member.service';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const TEAM = {
  id: 'channel-1',
  name: 'Team',
  memberIds: [NINO.id],
  createdAt: new Date('2026-01-01'),
};
const ONLY_NINO = { actorIds: [NINO.id], includesAdmins: false };

const setup = () => {
  const repository = {
    findRoom: vi.fn().mockResolvedValue(TEAM),
    addMember: vi.fn().mockResolvedValue(TEAM),
    removeMember: vi.fn().mockResolvedValue(TEAM),
  };
  const actorService = {
    find: vi.fn().mockResolvedValue({ actor: NINO, isAdmin: false }),
    findAccounts: vi.fn().mockResolvedValue([NINO]),
  };
  const realtimeBus = { emit: vi.fn() };
  const service = new MemberService(
    repository as unknown as ChannelRepository,
    actorService as unknown as ActorService,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
  );

  return { service, repository, actorService, realtimeBus };
};

describe('MemberService', () => {
  it('lists the members by name', async () => {
    const { service, actorService } = setup();

    expect(await service.list(TEAM.id)).toEqual([NINO]);
    expect(actorService.findAccounts).toHaveBeenCalledWith([NINO.id]);
  });

  it('shows the channel to a new member only', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.add(TEAM.id, NINO.id);

    expect(repository.addMember).toHaveBeenCalledWith(TEAM.id, NINO.id);
    expect(realtimeBus.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'channel.created', channelId: TEAM.id }),
      ONLY_NINO,
    );
  });

  it.each([null, { actor: { ...NINO, kind: 'guest' }, isAdmin: false }])(
    'refuses guests and strangers: %j',
    async (found) => {
      const { service, repository, actorService } = setup();
      actorService.find.mockResolvedValue(found);

      await expect(service.add(TEAM.id, NINO.id)).rejects.toMatchObject({
        status: 400,
        response: { errorKeys: [ChannelExceptionKeys.InvalidMember] },
      });
      expect(repository.addMember).not.toHaveBeenCalled();
    },
  );

  it('takes the channel away from a removed member', async () => {
    const { service, realtimeBus } = setup();

    await service.remove(TEAM.id, NINO.id);

    expect(realtimeBus.emit).toHaveBeenCalledWith(
      { type: 'channel.deleted', channelId: TEAM.id, data: {} },
      ONLY_NINO,
    );
  });

  it('leaves it with a removed admin, who still sees it', async () => {
    const { service, actorService, realtimeBus } = setup();
    actorService.find.mockResolvedValue({ actor: NINO, isAdmin: true });

    await service.remove(TEAM.id, NINO.id);

    expect(realtimeBus.emit).not.toHaveBeenCalled();
  });

  it('only works for restricted channels', async () => {
    const { service, repository } = setup();
    repository.addMember.mockResolvedValue(null);

    await expect(service.add('main', NINO.id)).rejects.toMatchObject({
      status: 404,
    });
  });
});
