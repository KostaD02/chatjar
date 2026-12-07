import { Module } from '@nestjs/common';

import { IdentityDomainModule } from '@chatjar/server/identity/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { AccountService } from './account.service';
import { ActorService } from './actor.service';
import { FirstAdminService } from './first-admin.service';
import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';
import { IdentityService } from './identity.service';
import { SessionService } from './session.service';

@Module({
  imports: [IdentityDomainModule, RealtimeDataAccessModule],
  controllers: [IdentityController],
  providers: [
    AccountService,
    ActorService,
    FirstAdminService,
    GuestService,
    IdentityService,
    SessionService,
  ],
  exports: [ActorService],
})
export class IdentityModule {}
