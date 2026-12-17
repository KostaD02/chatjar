import { ExecutionContext } from '@nestjs/common';

import { ActorKind } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from './actor.service';
import { UserGuard } from './user.guard';

const activate = (kind: ActorKind | null, request = {}) => {
  const session = kind && { actor: { kind } };
  const actorService = { resolve: () => Promise.resolve(session) };
  const context = { switchToHttp: () => ({ getRequest: () => request }) };

  return new UserGuard(
    actorService as unknown as ActorService,
    new ExceptionService(),
  ).canActivate(context as unknown as ExecutionContext);
};

describe('UserGuard', () => {
  it('lets a user through and puts the session on the request', async () => {
    const request = {};

    expect(await activate('user', request)).toBe(true);
    expect(request).toEqual({ session: { actor: { kind: 'user' } } });
  });

  it.each([null, 'guest', 'bot'] as const)('refuses %s', async (kind) => {
    await expect(activate(kind)).rejects.toMatchObject({ status: 403 });
  });
});
