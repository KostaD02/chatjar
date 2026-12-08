import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import type { Request } from 'express';

import { ActorRef } from '@chatjar/infra';

export interface ActorRequest extends Request {
  actor?: ActorRef;
}

// ? Needs the ActorGuard, which puts the actor on the request
export const CurrentActor = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<ActorRequest>().actor,
);
