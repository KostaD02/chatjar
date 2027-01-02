import { Module } from '@nestjs/common';

import { ChannelsDomainModule } from '@chatjar/server/channels/domain';
import { FilesDomainModule } from '@chatjar/server/files/domain';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesDomainModule } from '@chatjar/server/messages/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';
import { WebhooksDomainModule } from '@chatjar/server/webhooks/domain';

import { ChannelController } from './channel.controller';
import { ChannelService } from './channel.service';
import { DmController } from './dm.controller';
import { DmService } from './dm.service';
import { MemberService } from './member.service';
import { ReadPositionController } from './read-position.controller';
import { ReadPositionService } from './read-position.service';

@Module({
  imports: [
    ChannelsDomainModule,
    FilesDomainModule,
    IdentityModule,
    MessagesDomainModule,
    RealtimeDataAccessModule,
    WebhooksDomainModule,
  ],
  controllers: [ChannelController, DmController, ReadPositionController],
  providers: [ChannelService, DmService, MemberService, ReadPositionService],
  exports: [ChannelService],
})
export class ChannelsModule {}
