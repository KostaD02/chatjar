import { Module } from '@nestjs/common';

import { IdentityDomainModule } from '@chatjar/server/identity/domain';

import { GuestService } from './guest.service';
import { IdentityController } from './identity.controller';

@Module({
  imports: [IdentityDomainModule],
  controllers: [IdentityController],
  providers: [GuestService],
})
export class IdentityModule {}
