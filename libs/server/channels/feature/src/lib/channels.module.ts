import { Module } from '@nestjs/common';

import { ChannelsDomainModule } from '@chatjar/server/channels/domain';

import { ChannelService } from './channel.service';

@Module({
  imports: [ChannelsDomainModule],
  providers: [ChannelService],
  exports: [ChannelService],
})
export class ChannelsModule {}
