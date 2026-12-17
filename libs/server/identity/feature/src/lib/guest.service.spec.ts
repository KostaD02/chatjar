import { IdentityExceptionKeys } from '@chatjar/infra';

import {
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { hashToken, IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import { GuestEntity, GuestRepository } from '@chatjar/server/identity/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { GuestService } from './guest.service';

const buildGuest = (expiresInMs: number = IDENTITY_CONFIG.LIFETIME_MS) => ({
  id: 'guest-1',
  nickname: 'quiet-otter-4821',
  expiresAt: new Date(Date.now() + expiresInMs),
});

const setup = (allowsGuests = true) => {
  const repository = {
    create: vi.fn((guest: GuestEntity) =>
      Promise.resolve<object | null>({ id: 'guest-1', ...guest }),
    ),
    findActive: vi.fn().mockResolvedValue(buildGuest()),
    extend: vi.fn(),
    delete: vi.fn().mockResolvedValue(buildGuest()),
  };
  const realtimeBus = { disconnect: vi.fn() };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const webhookOutbox = { add: vi.fn() };
  const service = new GuestService(
    repository as unknown as GuestRepository,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
    {
      get: (key: string) => (key === 'ALLOW_GUESTS' ? allowsGuests : 60),
    } as unknown as EnvironmentService,
    realtimeBus as unknown as RealtimeBus,
    webhookOutbox as unknown as WebhookOutbox,
  );

  return { service, repository, rateLimit, realtimeBus, webhookOutbox };
};

describe('GuestService', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-01-01') }));
  afterEach(() => vi.useRealTimers());

  describe('create', () => {
    it('stores only the hash of the returned token', async () => {
      const { service, repository } = setup();

      const { actor, token } = await service.create();
      const [stored] = repository.create.mock.calls[0];

      expect(stored.tokenHash).toBe(hashToken(token));
      expect(JSON.stringify(stored)).not.toContain(token);
      expect(actor).toEqual({
        kind: 'guest',
        id: 'guest-1',
        name: stored.nickname,
      });
    });

    it('only tells admins who joined', async () => {
      const { service, webhookOutbox } = setup();

      const { actor } = await service.create();

      expect(webhookOutbox.add).toHaveBeenCalledWith(
        { type: 'user.joined', channelId: null, data: { user: actor } },
        { actorIds: [], includesAdmins: true },
      );
    });

    it('refuses new guests when they are turned off', async () => {
      const { service, repository } = setup(false);

      await expect(service.create()).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [IdentityExceptionKeys.GuestsOff] },
      });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('tries another nickname when one is taken', async () => {
      const { service, repository } = setup();
      repository.create.mockResolvedValueOnce(null);

      await service.create();

      expect(repository.create).toHaveBeenCalledTimes(2);
    });

    it('gives up after too many taken nicknames', async () => {
      const { service, repository } = setup();
      repository.create.mockResolvedValue(null);

      await expect(service.create()).rejects.toMatchObject({ status: 503 });
      expect(repository.create).toHaveBeenCalledTimes(
        IDENTITY_CONFIG.NICKNAME_ATTEMPTS,
      );
    });

    it('refuses new guests over the limit', async () => {
      const { service, repository, rateLimit } = setup();
      rateLimit.consume.mockResolvedValue(false);

      await expect(service.create()).rejects.toMatchObject({
        status: 429,
        response: { errorKeys: [IdentityExceptionKeys.TooManyGuests] },
      });
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('resume', () => {
    it('returns null without a token', async () => {
      const { service, repository } = setup();

      expect(await service.resume(undefined)).toBeNull();
      expect(repository.findActive).not.toHaveBeenCalled();
    });

    it('returns null for an unknown token', async () => {
      const { service, repository } = setup();
      repository.findActive.mockResolvedValue(null);

      expect(await service.resume('token')).toBeNull();
    });

    it('returns the guest behind the token', async () => {
      const { service, repository } = setup();

      expect(await service.resume('token')).toEqual({
        actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
        token: 'token',
      });
      expect(repository.findActive).toHaveBeenCalledWith(hashToken('token'));
      expect(repository.extend).not.toHaveBeenCalled();
    });

    it('extends a guest last extended over a day ago', async () => {
      const { service, repository } = setup();
      repository.findActive.mockResolvedValue(buildGuest(1000));

      await service.resume('token');

      expect(repository.extend).toHaveBeenCalledWith(
        'guest-1',
        new Date(Date.now() + IDENTITY_CONFIG.LIFETIME_MS),
      );
    });
  });

  describe('delete', () => {
    it('deletes the guest and closes their connections', async () => {
      const { service, repository, realtimeBus } = setup();

      await service.delete('token');

      expect(repository.delete).toHaveBeenCalledWith(hashToken('token'));
      expect(realtimeBus.disconnect).toHaveBeenCalledWith(['guest-1']);
    });

    it('ignores a missing or unknown token', async () => {
      const { service, repository, realtimeBus } = setup();
      repository.delete.mockResolvedValue(null);

      await service.delete(undefined);
      await service.delete('unknown');

      expect(repository.delete).toHaveBeenCalledTimes(1);
      expect(realtimeBus.disconnect).not.toHaveBeenCalled();
    });
  });
});
