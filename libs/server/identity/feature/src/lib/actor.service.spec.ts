import { IncomingMessage } from 'node:http';

import { ActorRef } from '@chatjar/infra';

import { ActorService } from './actor.service';
import { GuestService } from './guest.service';
import { SessionService } from './session.service';

const GUEST: ActorRef = {
  kind: 'guest',
  id: 'guest-1',
  name: 'quiet-otter-4821',
};

const COOKIES = 'theme=dark; chatjar_guest=guest; chatjar_session=session';

const resolve = (cookie?: string, changes = {}) => {
  const guestService = {
    resume: async (token?: string) =>
      token === 'guest' ? { actor: GUEST, token } : null,
  };
  const sessionService = {
    resume: async (token?: string) =>
      token === 'session'
        ? {
            id: 'session-1',
            user: { id: 'user-1', username: 'nino', ...changes },
          }
        : null,
  };
  const service = new ActorService(
    guestService as unknown as GuestService,
    sessionService as unknown as SessionService,
  );

  return service.resolve({ headers: { cookie } } as IncomingMessage);
};

describe('ActorService', () => {
  it('finds the guest behind the cookie', async () => {
    expect(await resolve('chatjar_guest=guest')).toEqual({
      id: 'guest-1',
      actor: GUEST,
      isAdmin: false,
    });
  });

  it('prefers a signed-in user over a guest', async () => {
    expect(await resolve(COOKIES)).toEqual({
      id: 'session-1',
      actor: { kind: 'user', id: 'user-1', name: 'nino' },
      isAdmin: false,
    });
  });

  it('recognises an admin', async () => {
    expect(await resolve(COOKIES, { role: 'admin' })).toMatchObject({
      isAdmin: true,
    });
  });

  it('gives no access to an account that needs setup', async () => {
    expect(await resolve(COOKIES, { needsSetup: true })).toBeNull();
  });

  it.each([undefined, 'chatjar_guest=forged; chatjar_session=forged'])(
    'returns null for %s',
    async (cookie) => {
      expect(await resolve(cookie)).toBeNull();
    },
  );
});
