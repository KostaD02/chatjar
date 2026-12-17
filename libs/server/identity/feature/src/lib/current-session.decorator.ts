import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import type { Request } from 'express';

import type { ActorSession } from './actor.service';

export interface SessionRequest extends Request {
  session?: ActorSession;
}

// ? Needs the ActorGuard, which puts the session on the request
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SessionRequest>().session,
);
