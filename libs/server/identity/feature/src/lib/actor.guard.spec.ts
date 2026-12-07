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

const CONTEXT = {
  switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
} as unknown as ExecutionContext;

const activate = (session: ActorSession | null) => {
  const actorService = { resolve: () => Promise.resolve(session) };

  return new ActorGuard(
    actorService as unknown as ActorService,
    new ExceptionService(),
  ).canActivate(CONTEXT);
};

describe('ActorGuard', () => {
  it('lets an actor through', async () => {
    expect(await activate(SESSION)).toBe(true);
  });

  it('refuses a request without an actor', async () => {
    await expect(activate(null)).rejects.toMatchObject({
      status: 401,
      response: { errorKeys: [ExceptionStatusKeys.Unauthorized] },
    });
  });
});
