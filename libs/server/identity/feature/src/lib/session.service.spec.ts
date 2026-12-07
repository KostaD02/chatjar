import { hashToken, IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import {
  SessionEntity,
  SessionRepository,
  UserRepository,
} from '@chatjar/server/identity/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { SessionService } from './session.service';

const USER = { id: 'user-1', username: 'nino' };

const buildSession = (expiresInMs: number = IDENTITY_CONFIG.LIFETIME_MS) => ({
  id: 'session-1',
  userId: 'user-1',
  expiresAt: new Date(Date.now() + expiresInMs),
});

const setup = () => {
  const sessions = {
    create: vi.fn((_: SessionEntity) => Promise.resolve()),
    findActive: vi.fn().mockResolvedValue(buildSession()),
    extend: vi.fn(),
    delete: vi.fn().mockResolvedValue(buildSession()),
    deleteAll: vi.fn().mockResolvedValue(['session-2', 'session-3']),
  };
  const users = { findById: vi.fn().mockResolvedValue(USER) };
  const realtimeBus = { disconnect: vi.fn() };
  const service = new SessionService(
    sessions as unknown as SessionRepository,
    users as unknown as UserRepository,
    realtimeBus as unknown as RealtimeBus,
  );

  return { service, sessions, users, realtimeBus };
};

describe('SessionService', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-01-01') }));
  afterEach(() => vi.useRealTimers());

  it('stores only the hash of a new token', async () => {
    const { service, sessions } = setup();

    const token = await service.create('user-1');
    const [stored] = sessions.create.mock.calls[0];

    expect(stored).toMatchObject({
      userId: 'user-1',
      tokenHash: hashToken(token),
    });
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('returns the user behind a token', async () => {
    const { service, sessions } = setup();

    expect(await service.resume('token')).toEqual({
      id: 'session-1',
      user: USER,
      token: 'token',
    });
    expect(sessions.extend).not.toHaveBeenCalled();
  });

  it('extends a session last extended over a day ago', async () => {
    const { service, sessions } = setup();
    sessions.findActive.mockResolvedValue(buildSession(1000));

    await service.resume('token');

    expect(sessions.extend).toHaveBeenCalledWith(
      'session-1',
      new Date(Date.now() + IDENTITY_CONFIG.LIFETIME_MS),
    );
  });

  it('returns null without a token, a session or a user', async () => {
    const { service, sessions, users } = setup();

    expect(await service.resume(undefined)).toBeNull();

    users.findById.mockResolvedValue(null);
    expect(await service.resume('token')).toBeNull();

    sessions.findActive.mockResolvedValue(null);
    expect(await service.resume('token')).toBeNull();
  });

  it('closes the connections of deleted sessions', async () => {
    const { service, realtimeBus } = setup();

    await service.delete('token');
    await service.deleteAll('user-1', 'session-1');

    expect(realtimeBus.disconnect.mock.calls).toEqual([
      [['session-1']],
      [['session-2', 'session-3']],
    ]);
  });
});
