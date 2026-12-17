import { Module } from '@nestjs/common';

import { ChannelsDomainModule } from '@chatjar/server/channels/domain';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesDomainModule } from '@chatjar/server/messages/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { ChannelController } from './channel.controller';
import { ChannelService } from './channel.service';

@Module({
  imports: [
    ChannelsDomainModule,
    IdentityModule,
    MessagesDomainModule,
    RealtimeDataAccessModule,
  ],
  controllers: [ChannelController],
  providers: [ChannelService],
  exports: [ChannelService],
})
export class ChannelsModule {}
