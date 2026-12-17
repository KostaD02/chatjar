import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from './actor.service';
import { SessionRequest } from './current-session.decorator';

@Injectable()
export class ActorGuard implements CanActivate {
  constructor(
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const session = await this.actorService.resolve(request);

    if (session) {
      request.session = session;
      return true;
    }

    return this.exceptionService.throw(
      ExceptionStatusKeys.Unauthorized,
      'Join as a guest or sign in first',
      [ExceptionStatusKeys.Unauthorized],
    );
  }
}
