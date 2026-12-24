import { Logger } from '@nestjs/common';

import { verifyPassword } from '@chatjar/server/identity/core';
import {
  NewUser,
  UserDocument,
  UserEntity,
  UserRepository,
} from '@chatjar/server/identity/domain';

import { FirstAdminService } from './first-admin.service';
import { SessionService } from './session.service';

const setup = (admin: Partial<UserEntity> | null) => {
  const logSpy = vi
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  const repository = {
    findAdmin: vi.fn(async (needsSetup?: boolean) =>
      admin && (needsSetup === undefined || admin.needsSetup === needsSetup)
        ? { id: 'admin-1', ...admin }
        : null,
    ),
    create: vi.fn(async (user: NewUser) => user),
    renewSetupPassword: vi.fn(
      async (
        _: UserDocument,
        passwordHash: string,
      ): Promise<object | null> => ({
        ...admin,
        passwordHash,
      }),
    ),
  };
  const sessionService = { deleteAll: vi.fn() };
  const service = new FirstAdminService(
    repository as unknown as UserRepository,
    sessionService as unknown as SessionService,
  );
  const loggedPassword = () =>
    /password "([^"]+)"/.exec(logSpy.mock.calls[0][0])?.[1] ?? '';

  return { service, repository, sessionService, logSpy, loggedPassword };
};

describe('FirstAdminService', () => {
  afterEach(() => vi.restoreAllMocks());

  it('creates an admin and logs a working password', async () => {
    const { service, repository, loggedPassword } = setup(null);

    await service.onModuleInit();
    const [{ passwordHash, ...admin }] = repository.create.mock.calls[0];

    expect(admin).toEqual({
      username: 'admin',
      role: 'admin',
      needsSetup: true,
    });
    expect(await verifyPassword(loggedPassword(), passwordHash)).toBe(true);
  });

  it('issues a new password and ends old sessions until setup is done', async () => {
    const { service, repository, sessionService, loggedPassword } = setup({
      username: 'kosta',
      needsSetup: true,
    });

    await service.onModuleInit();
    const [pending, passwordHash] = repository.renewSetupPassword.mock.calls[0];

    expect(pending.id).toBe('admin-1');
    expect(await verifyPassword(loggedPassword(), passwordHash)).toBe(true);
    expect(sessionService.deleteAll).toHaveBeenCalledWith('admin-1');
  });

  it('logs nothing when another server renewed the password first', async () => {
    const { service, repository, logSpy } = setup({ needsSetup: true });
    repository.renewSetupPassword.mockResolvedValueOnce(null);

    await service.onModuleInit();

    expect(logSpy).not.toHaveBeenCalled();
  });

  it('does nothing once an admin is set up', async () => {
    const { service, repository, logSpy } = setup({ needsSetup: false });

    await service.onModuleInit();

    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.renewSetupPassword).not.toHaveBeenCalled();
    expect(logSpy).not.toHaveBeenCalled();
  });
});
