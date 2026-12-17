import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from './actor.service';
import { SessionRequest } from './current-session.decorator';

@Injectable()
export class UserGuard implements CanActivate {
  constructor(
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const session = await this.actorService.resolve(request);

    if (session?.actor.kind === 'user') {
      request.session = session;
      return true;
    }

    return this.exceptionService.throw(
      ExceptionStatusKeys.Forbidden,
      'Only registered users can do this',
      [ExceptionStatusKeys.Forbidden],
    );
  }
}
