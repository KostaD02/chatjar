import { Module } from '@nestjs/common';

import { FilesDomainModule } from '@chatjar/server/files/domain';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesModule } from '@chatjar/server/messages/feature';
import { ModerationDomainModule } from '@chatjar/server/moderation/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { ModerationController } from './moderation.controller';
import { ReportController } from './report.controller';
import { ReportService } from './report.service';
import { RestrictionService } from './restriction.service';

@Module({
  imports: [
    FilesDomainModule,
    IdentityModule,
    MessagesModule,
    ModerationDomainModule,
    RealtimeDataAccessModule,
  ],
  controllers: [ModerationController, ReportController],
  providers: [ReportService, RestrictionService],
})
export class ModerationModule {}
