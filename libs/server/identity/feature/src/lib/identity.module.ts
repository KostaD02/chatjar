import { Module } from '@nestjs/common';

import { IdentityDomainModule } from '@chatjar/server/identity/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { ActorService } from './actor.service';
import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';

@Module({
  imports: [IdentityDomainModule, RealtimeDataAccessModule],
  controllers: [IdentityController],
  providers: [ActorService, GuestService],
  exports: [ActorService],
})
export class IdentityModule {}
