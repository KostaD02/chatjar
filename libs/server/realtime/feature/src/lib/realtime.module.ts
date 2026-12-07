import { Module } from '@nestjs/common';

import { ChannelsModule } from '@chatjar/server/channels/feature';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesModule } from '@chatjar/server/messages/feature';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { FrameHandler } from './frame-handler.service';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [
    ChannelsModule,
    IdentityModule,
    MessagesModule,
    RealtimeDataAccessModule,
  ],
  providers: [FrameHandler, RealtimeGateway],
})
export class RealtimeModule {}
