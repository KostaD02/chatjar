import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import {
  ApiScope,
  BotExceptionKeys,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { ActorGuard } from './actor.guard';
import { ActorService, ActorSession } from './actor.service';
import { Scope } from './scope.decorator';

const SESSION: ActorSession = {
  id: 'guest-1',
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  isAdmin: false,
};
const BOT: ActorSession = {
  id: 'bot-1',
  actor: { kind: 'bot', id: 'bot-1', name: 'echo_bot' },
  isAdmin: false,
  bot: { ownerId: 'user-1', scopes: ['messages:read'] },
};

const activate = (
  session: ActorSession | null,
  {
    request = {},
    scope = undefined as ApiScope | undefined,
    isAllowed = true,
  } = {},
) => {
  const handler = () => undefined;
  const actorService = { resolve: () => Promise.resolve(session) };
  const rateLimit = { consume: vi.fn().mockResolvedValue(isAllowed) };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
  };

  if (scope) {
    Scope(scope)(handler);
  }

  return new ActorGuard(
    new Reflector(),
    actorService as unknown as ActorService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
  ).canActivate(context as unknown as ExecutionContext);
};

describe('ActorGuard', () => {
  it('lets an actor through and puts the session on the request', async () => {
    const request = {};

    expect(await activate(SESSION, { request })).toBe(true);
    expect(request).toEqual({ session: SESSION });
  });

  it('refuses a request without an actor', async () => {
    await expect(activate(null)).rejects.toMatchObject({
      status: 401,
      response: { errorKeys: [ExceptionStatusKeys.Unauthorized] },
    });
  });

  it('lets a bot do what its key allows', async () => {
    expect(await activate(BOT, { scope: 'messages:read' })).toBe(true);
  });

  it.each([undefined, 'messages:write'] as const)(
    'refuses a bot where the scope is %s',
    async (scope) => {
      await expect(activate(BOT, { scope })).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [BotExceptionKeys.MissingScope] },
      });
    },
  );

  it('limits how often a bot can ask', async () => {
    await expect(
      activate(BOT, { scope: 'messages:read', isAllowed: false }),
    ).rejects.toMatchObject({ status: 429 });
  });
});
