import { Module } from '@nestjs/common';

import { ChannelsModule } from '@chatjar/server/channels/feature';
import { FilesDomainModule } from '@chatjar/server/files/domain';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesDomainModule } from '@chatjar/server/messages/domain';
import { ModerationDomainModule } from '@chatjar/server/moderation/domain';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';
import { WebhooksDomainModule } from '@chatjar/server/webhooks/domain';

import { ImageService } from './image.service';
import { MessageController } from './message.controller';
import { MessageService } from './message.service';

@Module({
  imports: [
    MessagesDomainModule,
    ChannelsModule,
    FilesDomainModule,
    IdentityModule,
    ModerationDomainModule,
    RealtimeDataAccessModule,
    WebhooksDomainModule,
  ],
  controllers: [MessageController],
  providers: [ImageService, MessageService],
  exports: [ImageService, MessageService],
})
export class MessagesModule {}
