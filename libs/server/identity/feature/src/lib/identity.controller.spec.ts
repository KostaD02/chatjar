import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';

import { IdentityExceptionKeys } from '@chatjar/infra';

import {
  createValidationPipe,
  ExceptionService,
} from '@chatjar/server/infra/core';

import { AccountService } from './account.service';
import { ActorService } from './actor.service';
import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';
import { PasswordResetService } from './password-reset.service';
import { SessionService } from './session.service';

const GUEST = {
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  token: 'guest',
};
const USER = { id: 'user-1', username: 'nino', needsSetup: false };
const ADMIN = {
  id: 'admin-1',
  username: 'admin',
  role: 'admin',
  needsSetup: true,
};
const CREDENTIALS = { username: ' Nino ', password: 'correct horse' };

const GUEST_IDENTITY = {
  actor: GUEST.actor,
  needsSetup: false,
  isAdmin: false,
  ban: null,
  allowsGuests: true,
};
const USER_IDENTITY = {
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  needsSetup: false,
  isAdmin: false,
  ban: null,
  allowsGuests: true,
};

const buildSession = (user: object) => ({
  id: 'session-1',
  user,
  token: 'session',
});

describe('IdentityController', () => {
  let app: NestExpressApplication;
  let baseUrl: string;

  const accountService = {
    signUp: vi.fn(),
    signIn: vi.fn(),
    setUp: vi.fn(),
    changePassword: vi.fn(),
  };
  const actorService = { findBan: vi.fn(), findRestricted: vi.fn() };
  const guestService = {
    isAllowed: true,
    resume: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  };
  const passwordResetService = { use: vi.fn() };
  const sessionService = {
    resume: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
  };

  const request = async (
    method: string,
    path = '',
    body?: object,
    headers: Record<string, string> = {},
  ) => {
    const response = await fetch(`${baseUrl}/identity${path}`, {
      method,
      headers: {
        cookie: 'chatjar_guest=guest; chatjar_session=session',
        'content-type': 'application/json',
        ...headers,
      },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();

    return {
      status: response.status,
      headers: response.headers,
      cookies: response.headers.getSetCookie(),
      body: text && JSON.parse(text),
    };
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [IdentityController],
      providers: [
        ExceptionService,
        IdentityService,
        { provide: AccountService, useValue: accountService },
        { provide: ActorService, useValue: actorService },
        { provide: GuestService, useValue: guestService },
        { provide: PasswordResetService, useValue: passwordResetService },
        { provide: SessionService, useValue: sessionService },
      ],
    }).compile();

    app = module.createNestApplication<NestExpressApplication>();
    app.useGlobalPipes(createValidationPipe(new ExceptionService()));
    app.set('trust proxy', 1);
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    guestService.isAllowed = true;
    actorService.findBan.mockResolvedValue(null);
    actorService.findRestricted.mockResolvedValue(null);
    guestService.resume.mockResolvedValue(null);
    guestService.create.mockResolvedValue(GUEST);
    sessionService.resume.mockResolvedValue(null);
    sessionService.create.mockResolvedValue('new-session');
    passwordResetService.use.mockResolvedValue(USER);
    accountService.signUp.mockResolvedValue(USER);
    accountService.signIn.mockResolvedValue(USER);
    accountService.setUp.mockResolvedValue({ ...ADMIN, ...USER });
  });

  afterAll(() => app.close());

  describe('load', () => {
    it('returns no actor and sets no cookie for a new visitor', async () => {
      const { body, cookies, headers } = await request('GET');

      expect(body).toEqual({
        actor: null,
        needsSetup: false,
        isAdmin: false,
        ban: null,
        allowsGuests: true,
      });
      expect(cookies).toEqual([]);
      expect(headers.get('cache-control')).toBe('no-store');
    });

    it('returns the current guest and renews the cookie', async () => {
      guestService.resume.mockResolvedValue(GUEST);

      const { body, cookies } = await request('GET');

      expect(body).toEqual(GUEST_IDENTITY);
      expect(cookies[0]).toContain('chatjar_guest=guest');
    });

    it('signs guests out but keeps their cookie when they are turned off', async () => {
      guestService.resume.mockResolvedValue(GUEST);
      guestService.isAllowed = false;

      const { body, cookies } = await request('GET');

      expect(body).toEqual({
        ...GUEST_IDENTITY,
        actor: null,
        allowsGuests: false,
      });
      expect(cookies[0]).toContain('chatjar_guest=guest');
    });

    it('returns the signed-in user and renews the cookie', async () => {
      sessionService.resume.mockResolvedValue(buildSession(USER));

      const { body, cookies } = await request('GET');

      expect(body).toEqual(USER_IDENTITY);
      expect(cookies[0]).toContain('chatjar_session=session');
    });

    it('hides the actor until the account is set up', async () => {
      sessionService.resume.mockResolvedValue(buildSession(ADMIN));

      const { body } = await request('GET');

      expect(body).toEqual({
        actor: null,
        needsSetup: true,
        isAdmin: false,
        ban: null,
        allowsGuests: true,
      });
    });
  });

  describe('joinAsGuest', () => {
    it('creates a guest with a protected cookie', async () => {
      const { body, cookies } = await request('POST', '/guest');

      expect(body).toEqual(GUEST_IDENTITY);
      expect(cookies[0]).toContain('HttpOnly');
      expect(cookies[0]).toContain('SameSite=Strict');
      expect(cookies[0]).toContain('Max-Age=2592000');
      expect(cookies[0]).not.toContain('Secure');
    });

    it('marks the cookie secure behind an HTTPS proxy', async () => {
      const { cookies } = await request('POST', '/guest', undefined, {
        'x-forwarded-proto': 'https',
      });

      expect(cookies[0]).toContain('Secure');
    });

    it('keeps an existing guest or user', async () => {
      guestService.resume.mockResolvedValue(GUEST);
      expect((await request('POST', '/guest')).body).toEqual(GUEST_IDENTITY);

      sessionService.resume.mockResolvedValue(buildSession(USER));
      expect((await request('POST', '/guest')).body).toEqual(USER_IDENTITY);

      expect(guestService.create).not.toHaveBeenCalled();
    });
  });

  describe.each(['/sign-up', '/sign-in'])('%s', (path) => {
    it('starts a session and drops the previous identity', async () => {
      const { body, cookies } = await request('POST', path, CREDENTIALS);

      expect(body).toEqual(USER_IDENTITY);
      expect(guestService.delete).toHaveBeenCalledWith('guest');
      expect(sessionService.delete).toHaveBeenCalledWith('session');
      expect(cookies).toEqual([
        expect.stringContaining('chatjar_guest=;'),
        expect.stringMatching(/^chatjar_session=new-session;.*HttpOnly/),
      ]);
    });

    it('ignores case and spaces around the username', async () => {
      await request('POST', path, CREDENTIALS);

      const [[credentials]] = [
        ...accountService.signUp.mock.calls,
        ...accountService.signIn.mock.calls,
      ];

      expect(credentials).toEqual({ ...CREDENTIALS, username: 'nino' });
    });

    it('refuses an invalid username', async () => {
      const { status, body } = await request('POST', path, {
        ...CREDENTIALS,
        username: 'quiet-otter-4821',
      });

      expect(status).toBe(400);
      expect(body.errorKeys).toEqual([IdentityExceptionKeys.InvalidUsername]);
    });
  });

  it('refuses a short password for a new account', async () => {
    const { status, body } = await request('POST', '/sign-up', {
      ...CREDENTIALS,
      password: 'short',
    });

    expect(status).toBe(400);
    expect(body.errorKeys).toEqual([IdentityExceptionKeys.InvalidPassword]);
  });

  describe('when restricted', () => {
    const BAN = { expiresAt: null };

    it('tells a banned guest and gives them no new nickname', async () => {
      guestService.resume.mockResolvedValue(GUEST);
      actorService.findBan.mockResolvedValue(BAN);
      const banned = { ...GUEST_IDENTITY, actor: null, ban: BAN };

      expect((await request('GET')).body).toEqual(banned);
      expect((await request('POST', '/guest')).body).toEqual(banned);
      expect(guestService.create).not.toHaveBeenCalled();
    });

    it('refuses a new account', async () => {
      actorService.findRestricted.mockResolvedValue(USER_IDENTITY.actor);

      const { status, body } = await request('POST', '/sign-up', CREDENTIALS);

      expect(status).toBe(403);
      expect(body.errorKeys).toEqual([IdentityExceptionKeys.Restricted]);
      expect(accountService.signUp).not.toHaveBeenCalled();
    });

    it('lets a user sign out but keeps a guest', async () => {
      actorService.findRestricted.mockResolvedValue(GUEST.actor);

      expect((await request('DELETE')).status).toBe(403);
      expect(guestService.delete).not.toHaveBeenCalled();

      actorService.findRestricted.mockResolvedValue(USER_IDENTITY.actor);

      expect((await request('DELETE')).status).toBe(204);
    });
  });

  describe('setUp', () => {
    it('sets up the account and ends its other sessions', async () => {
      sessionService.resume.mockResolvedValue(buildSession(ADMIN));

      const { body } = await request('POST', '/setup', CREDENTIALS);

      expect(body).toEqual({ ...USER_IDENTITY, isAdmin: true });
      expect(sessionService.deleteAll).toHaveBeenCalledWith(
        'admin-1',
        'session-1',
      );
    });

    it('is closed to everyone else', async () => {
      expect((await request('POST', '/setup', CREDENTIALS)).status).toBe(401);

      sessionService.resume.mockResolvedValue(buildSession(USER));

      expect((await request('POST', '/setup', CREDENTIALS)).status).toBe(401);
      expect(accountService.setUp).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    const CHANGE = {
      currentPassword: 'correct horse',
      newPassword: 'battery staple',
    };

    it('changes the password and ends other sessions', async () => {
      sessionService.resume.mockResolvedValue(buildSession(USER));

      const { status } = await request('PUT', '/password', CHANGE);

      expect(status).toBe(204);
      expect(accountService.changePassword).toHaveBeenCalledWith(USER, CHANGE);
      expect(sessionService.deleteAll).toHaveBeenCalledWith(
        'user-1',
        'session-1',
      );
    });

    it('needs a finished account', async () => {
      sessionService.resume.mockResolvedValue(buildSession(ADMIN));

      expect((await request('PUT', '/password', CHANGE)).status).toBe(401);
      expect(accountService.changePassword).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const RESET = { token: 'a'.repeat(43), password: 'battery staple' };

    it('ends every session and signs in', async () => {
      const { body, cookies } = await request('POST', '/reset-password', RESET);

      expect(body).toEqual(USER_IDENTITY);
      expect(passwordResetService.use).toHaveBeenCalledWith(RESET);
      expect(sessionService.deleteAll).toHaveBeenCalledWith('user-1');
      expect(cookies[1]).toContain('chatjar_session=new-session');
    });

    it('refuses a broken link', async () => {
      const { status, body } = await request('POST', '/reset-password', {
        ...RESET,
        token: { $ne: null },
      });

      expect(status).toBe(400);
      expect(body.errorKeys).toEqual([IdentityExceptionKeys.InvalidResetLink]);
    });
  });

  it('deletes the identity and its cookies when leaving', async () => {
    const { status, cookies } = await request('DELETE');

    expect(status).toBe(204);
    expect(guestService.delete).toHaveBeenCalledWith('guest');
    expect(sessionService.delete).toHaveBeenCalledWith('session');
    expect(cookies).toEqual([
      expect.stringContaining('chatjar_session=; Path=/; Expires=Thu, 01 Jan'),
      expect.stringContaining('chatjar_guest=; Path=/; Expires=Thu, 01 Jan'),
    ]);
  });
});
