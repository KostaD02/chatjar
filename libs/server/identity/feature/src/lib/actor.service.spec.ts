import { IncomingMessage } from 'node:http';

import { ActorService } from './actor.service';
import { GuestService } from './guest.service';

const ACTOR = { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' };

const setup = () => {
  const guestService = {
    resume: vi.fn((token?: string) =>
      Promise.resolve(token === 'token' ? { actor: ACTOR, token } : null),
    ),
  };
  const service = new ActorService(guestService as unknown as GuestService);

  return (cookie?: string) =>
    service.resolve({ headers: { cookie } } as IncomingMessage);
};

describe('ActorService', () => {
  it('finds the guest behind the cookie', async () => {
    expect(await setup()('theme=dark; chatjar_guest=token')).toEqual(ACTOR);
  });

  it.each([undefined, 'chatjar_guest=forged'])(
    'returns null for %s',
    async (cookie) => {
      expect(await setup()(cookie)).toBeNull();
    },
  );
});
