import { Module } from '@nestjs/common';

import { ChannelsModule } from '@chatjar/server/channels/feature';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesDomainModule } from '@chatjar/server/messages/domain';
import { ModerationDomainModule } from '@chatjar/server/moderation/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';

import { MessageController } from './message.controller';
import { MessageService } from './message.service';

@Module({
  imports: [
    MessagesDomainModule,
    ChannelsModule,
    IdentityModule,
    ModerationDomainModule,
    RealtimeDataAccessModule,
  ],
  controllers: [MessageController],
  providers: [MessageService],
  exports: [MessageService],
})
export class MessagesModule {}
