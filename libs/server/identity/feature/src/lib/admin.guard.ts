import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import type { Request } from 'express';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from './actor.service';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const session = await this.actorService.resolve(request);

    return (
      session?.isAdmin ||
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Only an admin can do this',
        [ExceptionStatusKeys.Forbidden],
      )
    );
  }
}
