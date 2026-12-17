import { IdentityExceptionKeys } from '@chatjar/infra';

import {
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { hashPassword, verifyPassword } from '@chatjar/server/identity/core';
import {
  NewUser,
  UserDocument,
  UserEntity,
  UserRepository,
} from '@chatjar/server/identity/domain';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { AccountService } from './account.service';

const USER = { id: 'user-1', username: 'nino' } as UserDocument;
const PASSWORD = 'correct horse';
const CREDENTIALS = { username: 'nino', password: PASSWORD };

const setup = async () => {
  const repository = {
    create: vi.fn((user: NewUser) =>
      Promise.resolve<object | null>({ id: 'user-1', ...user }),
    ),
    update: vi.fn((_: string, changes: Partial<UserEntity>) =>
      Promise.resolve<object | null>({ ...USER, ...changes }),
    ),
    changePassword: vi.fn(),
    findByUsername: vi.fn().mockResolvedValue(USER),
    findPasswordHash: vi.fn().mockResolvedValue(await hashPassword(PASSWORD)),
  };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const webhookOutbox = { add: vi.fn() };
  const service = new AccountService(
    repository as unknown as UserRepository,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
    { get: () => 20 } as unknown as EnvironmentService,
    webhookOutbox as unknown as WebhookOutbox,
  );

  return { service, repository, rateLimit, webhookOutbox };
};

const failure = (status: number, errorKey: string) => ({
  status,
  response: { errorKeys: [errorKey] },
});

describe('AccountService', () => {
  describe('signUp', () => {
    it('creates a user with a hashed password', async () => {
      const { service, repository } = await setup();
      repository.findByUsername.mockResolvedValue(null);

      await service.signUp(CREDENTIALS);
      const [{ passwordHash, ...user }] = repository.create.mock.calls[0];

      expect(user).toEqual({
        username: 'nino',
        role: 'user',
        needsSetup: false,
      });
      expect(await verifyPassword(PASSWORD, passwordHash)).toBe(true);
    });

    it('only tells admins who joined, without the password', async () => {
      const { service, repository, webhookOutbox } = await setup();
      repository.findByUsername.mockResolvedValue(null);

      await service.signUp(CREDENTIALS);

      expect(webhookOutbox.add).toHaveBeenCalledWith(
        {
          type: 'user.joined',
          channelId: null,
          data: { user: { kind: 'user', id: 'user-1', name: 'nino' } },
        },
        { actorIds: [], includesAdmins: true },
      );
    });

    it('refuses a reserved username', async () => {
      const { service } = await setup();

      await expect(
        service.signUp({ ...CREDENTIALS, username: 'admin' }),
      ).rejects.toMatchObject(
        failure(400, IdentityExceptionKeys.ReservedUsername),
      );
    });

    it('refuses a taken username, even when both sign up at once', async () => {
      const { service, repository } = await setup();
      const taken = failure(409, IdentityExceptionKeys.UsernameTaken);

      await expect(service.signUp(CREDENTIALS)).rejects.toMatchObject(taken);

      repository.findByUsername.mockResolvedValue(null);
      repository.create.mockResolvedValue(null);

      await expect(service.signUp(CREDENTIALS)).rejects.toMatchObject(taken);
    });

    it('limits new accounts', async () => {
      const { service, repository, rateLimit } = await setup();
      repository.findByUsername.mockResolvedValue(null);
      rateLimit.consume.mockResolvedValue(false);

      await expect(service.signUp(CREDENTIALS)).rejects.toMatchObject(
        failure(429, IdentityExceptionKeys.TooManySignUps),
      );
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe('signIn', () => {
    it('returns the user for the right password', async () => {
      const { service } = await setup();

      expect(await service.signIn(CREDENTIALS)).toBe(USER);
    });

    it('gives the same error for a wrong password and an unknown user', async () => {
      const { service, repository } = await setup();
      const wrong = failure(401, IdentityExceptionKeys.WrongCredentials);

      await expect(
        service.signIn({ ...CREDENTIALS, password: 'guess' }),
      ).rejects.toMatchObject(wrong);

      repository.findByUsername.mockResolvedValue(null);

      await expect(service.signIn(CREDENTIALS)).rejects.toMatchObject(wrong);
    });

    it('limits attempts per username', async () => {
      const { service, repository, rateLimit } = await setup();
      rateLimit.consume.mockResolvedValue(false);

      await expect(service.signIn(CREDENTIALS)).rejects.toMatchObject(
        failure(429, IdentityExceptionKeys.TooManySignIns),
      );
      expect(rateLimit.consume).toHaveBeenCalledWith('passwords:nino', 10, 60);
      expect(repository.findPasswordHash).not.toHaveBeenCalled();
    });
  });

  it('keeps failed sign-ins of others apart from a signed-in person', async () => {
    const { service, rateLimit } = await setup();

    await service.changePassword(USER, {
      currentPassword: PASSWORD,
      newPassword: 'battery staple',
    });

    expect(rateLimit.consume).toHaveBeenCalledWith('passwords:user-1', 10, 60);
  });

  describe('setUp', () => {
    const NEW = { username: 'kosta', password: 'battery staple' };

    it('replaces the username and the password', async () => {
      const { service, repository } = await setup();

      await service.setUp(USER, NEW);
      const [id, changes] = repository.update.mock.calls[0];

      expect(id).toBe('user-1');
      expect(changes).toMatchObject({ username: 'kosta', needsSetup: false });
      expect(
        await verifyPassword(NEW.password, changes.passwordHash as string),
      ).toBe(true);
    });

    it('refuses to keep the generated username or password', async () => {
      const { service, repository } = await setup();

      await expect(
        service.setUp(USER, { ...NEW, username: 'admin' }),
      ).rejects.toMatchObject(
        failure(400, IdentityExceptionKeys.ReservedUsername),
      );
      await expect(
        service.setUp(USER, { ...NEW, password: PASSWORD }),
      ).rejects.toMatchObject(failure(400, IdentityExceptionKeys.SamePassword));
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('refuses a taken username', async () => {
      const { service, repository } = await setup();
      repository.update.mockResolvedValue(null);

      await expect(service.setUp(USER, NEW)).rejects.toMatchObject(
        failure(409, IdentityExceptionKeys.UsernameTaken),
      );
    });
  });

  describe('changePassword', () => {
    it('saves the new password', async () => {
      const { service, repository } = await setup();

      await service.changePassword(USER, {
        currentPassword: PASSWORD,
        newPassword: 'battery staple',
      });

      expect(repository.changePassword).toHaveBeenCalledWith(
        'user-1',
        expect.stringContaining('scrypt$'),
      );
    });

    it('needs the current password', async () => {
      const { service, repository } = await setup();

      await expect(
        service.changePassword(USER, {
          currentPassword: 'guess',
          newPassword: 'battery staple',
        }),
      ).rejects.toMatchObject(
        failure(400, IdentityExceptionKeys.WrongPassword),
      );
      expect(repository.changePassword).not.toHaveBeenCalled();
    });
  });
});
