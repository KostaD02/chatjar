import { ActorRef, ModerationExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from '@chatjar/server/identity/feature';
import { RestrictionRepository } from '@chatjar/server/moderation/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { RestrictionService } from './restriction.service';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };

const buildDocument = (i = 0) => ({
  id: `restriction-${i}`,
  actorId: NINO.id,
  actorKind: NINO.kind,
  actorName: NINO.name,
  type: 'mute',
  expiresAt: null,
});

const setup = () => {
  const repository = {
    findPage: vi.fn().mockResolvedValue([buildDocument()]),
    save: vi.fn(),
    delete: vi.fn(),
  };
  const actorService = {
    find: vi.fn().mockResolvedValue({ actor: NINO, isAdmin: false }),
  };
  const realtimeBus = { disconnect: vi.fn() };
  const service = new RestrictionService(
    repository as unknown as RestrictionRepository,
    actorService as unknown as ActorService,
    new ExceptionService(),
    realtimeBus as unknown as RealtimeBus,
  );

  return { service, repository, actorService, realtimeBus };
};

describe('RestrictionService', () => {
  afterEach(() => vi.useRealTimers());

  it('mutes for a while without disconnecting', async () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') });
    const { service, repository, realtimeBus } = setup();

    await service.restrict(NINO.id, { type: 'mute', minutes: 10 });

    expect(repository.save).toHaveBeenCalledWith(NINO.id, {
      actorKind: 'user',
      actorName: 'nino',
      type: 'mute',
      expiresAt: new Date('2026-01-01T12:10:00Z'),
    });
    expect(realtimeBus.disconnect).not.toHaveBeenCalled();
  });

  it('bans until lifted and disconnects right away', async () => {
    const { service, repository, realtimeBus } = setup();

    await service.restrict(NINO.id, { type: 'ban', minutes: null });

    expect(repository.save).toHaveBeenCalledWith(
      NINO.id,
      expect.objectContaining({ type: 'ban', expiresAt: null }),
    );
    expect(realtimeBus.disconnect).toHaveBeenCalledWith([NINO.id]);
  });

  it.each([
    [null, 404, ModerationExceptionKeys.ActorNotFound],
    [{ actor: NINO, isAdmin: true }, 403, ModerationExceptionKeys.AdminTarget],
  ])('refuses the target %j', async (target, status, errorKey) => {
    const { service, repository, actorService } = setup();
    actorService.find.mockResolvedValue(target);

    await expect(
      service.restrict(NINO.id, { type: 'ban', minutes: null }),
    ).rejects.toMatchObject({ status, response: { errorKeys: [errorKey] } });
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('lists restrictions page by page', async () => {
    const { service, repository } = setup();

    expect(await service.list()).toEqual({
      items: [
        { id: 'restriction-0', type: 'mute', actor: NINO, expiresAt: null },
      ],
      hasMore: false,
    });

    repository.findPage.mockResolvedValue(
      Array.from({ length: 51 }, (_, i) => buildDocument(i)),
    );
    const { items, hasMore } = await service.list('restriction-99');

    expect(repository.findPage).toHaveBeenLastCalledWith(51, 'restriction-99');
    expect(items).toHaveLength(50);
    expect(hasMore).toBe(true);
  });
});
