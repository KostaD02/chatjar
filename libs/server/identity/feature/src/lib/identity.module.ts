import { Module } from '@nestjs/common';

import { BotsDomainModule } from '@chatjar/server/bots/domain';
import { IdentityDomainModule } from '@chatjar/server/identity/domain';
import { ModerationDomainModule } from '@chatjar/server/moderation/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';
import { WebhooksDomainModule } from '@chatjar/server/webhooks/domain';

import { AccountService } from './account.service';
import { ActorService } from './actor.service';
import { FirstAdminService } from './first-admin.service';
import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';
import { PasswordResetService } from './password-reset.service';
import { SessionService } from './session.service';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [
    BotsDomainModule,
    IdentityDomainModule,
    ModerationDomainModule,
    RealtimeDataAccessModule,
    WebhooksDomainModule,
  ],
  controllers: [IdentityController, UserController],
  providers: [
    AccountService,
    ActorService,
    FirstAdminService,
    GuestService,
    IdentityService,
    PasswordResetService,
    SessionService,
    UserService,
  ],
  exports: [ActorService],
})
export class IdentityModule {}
