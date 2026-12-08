import { IncomingMessage } from 'node:http';

import { ActorRef, RestrictionType } from '@chatjar/infra';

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

const COOKIES = 'theme=dark; chatjar_guest=guest; chatjar_session=session';

const buildRequest = (cookie?: string) =>
  ({ headers: { cookie } }) as IncomingMessage;

const setup = (changes = {}, restriction?: RestrictionType) => {
  const user = { id: 'user-1', username: 'nino', ...changes };
  const guestService = {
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
  };
  const restrictions = {
    findActive: async () =>
      restriction
        ? { type: restriction, expiresAt: new Date('2026-01-01') }
        : null,
  };

  return new ActorService(
    guestService as unknown as GuestService,
    sessionService as unknown as SessionService,
    guests as unknown as GuestRepository,
    users as unknown as UserRepository,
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

    it('prefers a signed-in user over a guest', async () => {
      expect(await setup().resolve(buildRequest(COOKIES))).toEqual({
        id: 'session-1',
        actor: USER,
        isAdmin: false,
      });
    });

    it('recognises an admin', async () => {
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

    it.each([undefined, 'chatjar_guest=forged; chatjar_session=forged'])(
      'returns null for %s',
      async (cookie) => {
        expect(await setup().resolve(buildRequest(cookie))).toBeNull();
      },
    );
  });

  it.each(['mute', 'ban'] as const)(
    'recognises a request under a %s',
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

  it('finds a user or a guest by ID', async () => {
    const service = setup({ role: 'admin' });

    expect(await service.find('user-1')).toEqual({
      actor: USER,
      isAdmin: true,
    });
    expect(await service.find('guest-1')).toEqual({
      actor: GUEST,
      isAdmin: false,
    });
    expect(await service.find('gone')).toBeNull();
  });
});
