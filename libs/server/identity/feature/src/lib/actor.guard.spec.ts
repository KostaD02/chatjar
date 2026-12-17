import { ExecutionContext } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorGuard } from './actor.guard';
import { ActorService, ActorSession } from './actor.service';

const SESSION: ActorSession = {
  id: 'guest-1',
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  isAdmin: false,
};

const activate = (session: ActorSession | null, request = {}) => {
  const actorService = { resolve: () => Promise.resolve(session) };
  const context = { switchToHttp: () => ({ getRequest: () => request }) };

  return new ActorGuard(
    actorService as unknown as ActorService,
    new ExceptionService(),
  ).canActivate(context as unknown as ExecutionContext);
};

describe('ActorGuard', () => {
  it('lets an actor through and puts the session on the request', async () => {
    const request = {};

    expect(await activate(SESSION, request)).toBe(true);
    expect(request).toEqual({ session: SESSION });
  });

  it('refuses a request without an actor', async () => {
    await expect(activate(null)).rejects.toMatchObject({
      status: 401,
      response: { errorKeys: [ExceptionStatusKeys.Unauthorized] },
    });
  });
});
