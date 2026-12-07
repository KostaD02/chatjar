import { ExceptionStatusKeys, IdentityExceptionKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { hashToken, verifyPassword } from '@chatjar/server/identity/core';
import { UserRepository } from '@chatjar/server/identity/domain';

import { PasswordResetService } from './password-reset.service';

const USER = { id: 'user-1', username: 'nino' };
const RESET = { token: 'token', password: 'battery staple' };

const setup = () => {
  const repository = {
    saveReset: vi.fn().mockResolvedValue(true),
    hasReset: vi.fn().mockResolvedValue(true),
    useReset: vi.fn().mockResolvedValue(USER),
  };
  const service = new PasswordResetService(
    repository as unknown as UserRepository,
    new ExceptionService(),
  );

  return { service, repository };
};

describe('PasswordResetService', () => {
  afterEach(() => vi.useRealTimers());

  describe('create', () => {
    it('saves only a hash of the token, for 24 hours', async () => {
      vi.useFakeTimers({ now: new Date('2026-01-01T12:00:00Z') });
      const { service, repository } = setup();

      const { token } = await service.create('user-1');

      expect(repository.saveReset).toHaveBeenCalledWith(
        'user-1',
        hashToken(token),
        new Date('2026-01-02T12:00:00Z'),
      );
    });

    it('fails for an unknown user', async () => {
      const { service, repository } = setup();
      repository.saveReset.mockResolvedValue(false);

      await expect(service.create('user-1')).rejects.toMatchObject({
        status: 404,
        response: { errorKeys: [ExceptionStatusKeys.NotFound] },
      });
    });
  });

  describe('use', () => {
    const invalid = {
      status: 400,
      response: { errorKeys: [IdentityExceptionKeys.InvalidResetLink] },
    };

    it('saves the new password', async () => {
      const { service, repository } = setup();

      expect(await service.use(RESET)).toBe(USER);

      const [tokenHash, passwordHash] = repository.useReset.mock.calls[0];

      expect(tokenHash).toBe(hashToken(RESET.token));
      expect(await verifyPassword(RESET.password, passwordHash)).toBe(true);
    });

    it('refuses an unknown link before hashing the password', async () => {
      const { service, repository } = setup();
      repository.hasReset.mockResolvedValue(false);

      await expect(service.use(RESET)).rejects.toMatchObject(invalid);
      expect(repository.useReset).not.toHaveBeenCalled();
    });

    it('works once, even when the link is used twice at the same time', async () => {
      const { service, repository } = setup();
      repository.useReset.mockResolvedValue(null);

      await expect(service.use(RESET)).rejects.toMatchObject(invalid);
    });
  });
});
