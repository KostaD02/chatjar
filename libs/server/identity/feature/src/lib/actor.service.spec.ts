import { IncomingMessage } from 'node:http';

import { ActorRef, RestrictionType } from '@chatjar/infra';

import { BotRepository } from '@chatjar/server/bots/domain';
import { hashToken } from '@chatjar/server/identity/core';
import {
  GuestRepository,
  UserRepository,
} from '@chatjar/server/identity/domain';
import { RestrictionRepository } from '@chatjar/server/moderation/domain';

import { ActorService } from './actor.service';
import { GuestService } from './guest.service';
import { SessionService } from './session.service';

const GUEST: ActorRef = {
  kind: 'guest',
  id: 'guest-1',
  name: 'quiet-otter-4821',
};
const USER: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };

const BOT: ActorRef = { kind: 'bot', id: 'bot-1', name: 'echo_bot' };
const BOT_DOCUMENT = {
  ...BOT,
  ownerId: USER.id,
  scopes: ['messages:read'],
  lastUsedAt: null as Date | null,
};

const COOKIES = 'theme=dark; chatjar_guest=guest; chatjar_session=session';

const buildRequest = (cookie?: string, authorization?: string) =>
  ({ headers: { cookie, authorization } }) as IncomingMessage;

const markUsed = vi.fn();

const setup = (
  changes = {},
  restriction?: RestrictionType,
  allowsGuests = true,
) => {
  const user = {
    id: 'user-1',
    username: 'nino',
    role: 'user',
    ...changes,
  };
  const guestService = {
    isAllowed: allowsGuests,
    resume: async (token?: string) =>
      token === 'guest' ? { actor: GUEST, token } : null,
  };
  const sessionService = {
    resume: async (token?: string) =>
      token === 'session' ? { id: 'session-1', user } : null,
  };
  const guests = {
    findById: async (id: string) =>
      id === GUEST.id ? { id, nickname: GUEST.name } : null,
  };
  const users = {
    findById: async (id: string) => (id === user.id ? user : null),
    findByUsername: async (name: string) =>
      name === user.username ? user : null,
    findByIds: async () => [user],
    findPage: async () => [user],
  };
  const bots = {
    findById: async (id: string) => (id === BOT.id ? BOT_DOCUMENT : null),
    findByName: async (name: string) =>
      name === BOT.name ? BOT_DOCUMENT : null,
    findByIds: async () => [BOT_DOCUMENT],
    search: async () => [BOT_DOCUMENT],
    findByKey: async (hash: string) =>
      hash === hashToken('cj_key') ? BOT_DOCUMENT : null,
    markUsed,
  };
  const restrictions = {
    findActive: async (actorId: string, ownerId?: string) =>
      restriction && [actorId, ownerId].includes(USER.id)
        ? { type: restriction, expiresAt: new Date('2026-01-01') }
        : null,
  };

  return new ActorService(
    guestService as unknown as GuestService,
    sessionService as unknown as SessionService,
    guests as unknown as GuestRepository,
    users as unknown as UserRepository,
    bots as unknown as BotRepository,
    restrictions as unknown as RestrictionRepository,
  );
};

describe('ActorService', () => {
  describe('resolve', () => {
    it('finds the guest behind the cookie', async () => {
      const request = buildRequest('chatjar_guest=guest');

      expect(await setup().resolve(request)).toEqual({
        id: 'guest-1',
        actor: GUEST,
        isAdmin: false,
      });
    });

    it('keeps guests out when they are turned off', async () => {
      const service = setup({}, undefined, false);

      expect(
        await service.resolve(buildRequest('chatjar_guest=guest')),
      ).toBeNull();
      expect(await service.resolve(buildRequest(COOKIES))).not.toBeNull();
    });

    it('prefers a signed-in user over a guest', async () => {
      expect(await setup().resolve(buildRequest(COOKIES))).toEqual({
        id: 'session-1',
        actor: USER,
        isAdmin: false,
      });
    });

    it('recognizes an admin', async () => {
      const service = setup({ role: 'admin' });

      expect(await service.resolve(buildRequest(COOKIES))).toMatchObject({
        isAdmin: true,
      });
    });

    it('gives no access to an account that needs setup', async () => {
      const service = setup({ needsSetup: true });

      expect(await service.resolve(buildRequest(COOKIES))).toBeNull();
    });

    it('shuts out the banned but not the muted', async () => {
      const request = buildRequest(COOKIES);

      expect(await setup({}, 'ban').resolve(request)).toBeNull();
      expect(await setup({}, 'mute').resolve(request)).not.toBeNull();
    });

    it('finds the bot behind an API key', async () => {
      const request = buildRequest(COOKIES, 'Bearer cj_key');

      expect(await setup().resolve(request)).toEqual({
        id: BOT.id,
        actor: BOT,
        isAdmin: false,
        bot: { ownerId: USER.id, scopes: ['messages:read'] },
      });
      expect(markUsed).toHaveBeenCalledWith(BOT.id);
    });

    it('never falls back to cookies when the key is wrong', async () => {
      const request = buildRequest(COOKIES, 'Bearer cj_wrong');

      expect(await setup().resolve(request)).toBeNull();
    });

    it('shuts out the bots of a banned user', async () => {
      const request = buildRequest(undefined, 'Bearer cj_key');

      expect(await setup({}, 'ban').resolve(request)).toBeNull();
    });

    it.each([undefined, 'chatjar_guest=forged; chatjar_session=forged'])(
      'returns null for %s',
      async (cookie) => {
        expect(await setup().resolve(buildRequest(cookie))).toBeNull();
      },
    );
  });

  it.each(['mute', 'ban'] as const)(
    'recognizes a request under a %s',
    async (type) => {
      const request = buildRequest(COOKIES);

      expect(await setup({}, type).findRestricted(request)).toEqual(USER);
      expect(await setup().findRestricted(request)).toBeNull();
    },
  );

  it('tells until when an actor is banned', async () => {
    expect(await setup({}, 'ban').findBan('user-1')).toEqual({
      expiresAt: '2026-01-01T00:00:00.000Z',
    });
    expect(await setup({}, 'mute').findBan('user-1')).toBeNull();
  });

  it('finds accounts of users and bots', async () => {
    const service = setup();

    expect(await service.findAccount('nino')).toEqual(USER);
    expect(await service.findAccount('echo_bot')).toEqual(BOT);
    expect(await service.findAccount('nobody')).toBeNull();
    expect(await service.findAccounts([USER.id, BOT.id])).toEqual([USER, BOT]);
    expect(await service.searchAccounts('o')).toEqual([USER, BOT]);
  });

  it('finds a user, a bot or a guest by ID', async () => {
    const service = setup({ role: 'admin' });

    expect(await service.find('user-1')).toEqual({
      actor: USER,
      isAdmin: true,
    });
    expect(await service.find('guest-1')).toEqual({
      actor: GUEST,
      isAdmin: false,
    });
    expect(await service.find('bot-1')).toEqual({ actor: BOT, isAdmin: false });
    expect(await service.find('gone')).toBeNull();
  });
});
