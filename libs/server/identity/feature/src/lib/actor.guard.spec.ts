import { ExecutionContext } from '@nestjs/common';

import { ActorRef, ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorGuard } from './actor.guard';
import { ActorService } from './actor.service';

const GUEST: ActorRef = {
  kind: 'guest',
  id: 'guest-1',
  name: 'quiet-otter-4821',
};

const CONTEXT = {
  switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
} as unknown as ExecutionContext;

const activate = (actor: ActorRef | null) => {
  const actorService = { resolve: () => Promise.resolve(actor) };

  return new ActorGuard(
    actorService as unknown as ActorService,
    new ExceptionService(),
  ).canActivate(CONTEXT);
};

describe('ActorGuard', () => {
  it('lets an actor through', async () => {
    expect(await activate(GUEST)).toBe(true);
  });

  it('refuses a request without an actor', async () => {
    await expect(activate(null)).rejects.toMatchObject({
      status: 401,
      response: { errorKeys: [ExceptionStatusKeys.Unauthorized] },
    });
  });
});
