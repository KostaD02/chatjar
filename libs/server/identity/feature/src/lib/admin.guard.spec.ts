import { ExecutionContext } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService, ActorSession } from './actor.service';
import { AdminGuard } from './admin.guard';

const ADMIN: ActorSession = {
  id: 'session-1',
  actor: { kind: 'user', id: 'user-1', name: 'kosta' },
  isAdmin: true,
};

const CONTEXT = {
  switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
} as unknown as ExecutionContext;

const activate = (session: ActorSession | null) => {
  const actorService = { resolve: () => Promise.resolve(session) };

  return new AdminGuard(
    actorService as unknown as ActorService,
    new ExceptionService(),
  ).canActivate(CONTEXT);
};

describe('AdminGuard', () => {
  it('lets an admin through', async () => {
    expect(await activate(ADMIN)).toBe(true);
  });

  it.each([null, { ...ADMIN, isAdmin: false }])(
    'refuses everyone else',
    async (session) => {
      await expect(activate(session)).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [ExceptionStatusKeys.Forbidden] },
      });
    },
  );
});
