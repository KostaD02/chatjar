import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import {
  ApiScope,
  BotExceptionKeys,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { ActorService, ActorSession } from './actor.service';
import { SessionRequest } from './current-session.decorator';
import { SCOPE_KEY } from './scope.decorator';

const BOT_REQUESTS_PER_MINUTE = 300;

@Injectable()
export class ActorGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly actorService: ActorService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const session = await this.actorService.resolve(request);

    if (!session) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Unauthorized,
        'Join as a guest or sign in first',
        [ExceptionStatusKeys.Unauthorized],
      );
    }

    if (session.bot) {
      this.assertScope(
        session.bot,
        this.reflector.get(SCOPE_KEY, context.getHandler()),
      );
      await this.assertWithinLimit(session.actor.id);
    }

    request.session = session;

    return true;
  }

  private assertScope(
    { scopes }: NonNullable<ActorSession['bot']>,
    scope: ApiScope | undefined,
  ): void {
    if (!scope || !scopes.includes(scope)) {
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        scope ? `This needs the ${scope} scope` : 'Bots cannot do this',
        [BotExceptionKeys.MissingScope],
      );
    }
  }

  private async assertWithinLimit(botId: string): Promise<void> {
    const isAllowed = await this.rateLimitService.consume(
      `bot-requests:${botId}`,
      BOT_REQUESTS_PER_MINUTE,
      60,
    );

    if (!isAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'Too many requests, try again in a minute',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }
  }
}
