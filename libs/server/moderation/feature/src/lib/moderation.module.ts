import { Module } from '@nestjs/common';

import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesModule } from '@chatjar/server/messages/feature';
import { ModerationDomainModule } from '@chatjar/server/moderation/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { ModerationController } from './moderation.controller';
import { RestrictionService } from './restriction.service';

@Module({
  imports: [
    IdentityModule,
    MessagesModule,
    ModerationDomainModule,
    RealtimeDataAccessModule,
  ],
  controllers: [ModerationController],
  providers: [RestrictionService],
})
export class ModerationModule {}
