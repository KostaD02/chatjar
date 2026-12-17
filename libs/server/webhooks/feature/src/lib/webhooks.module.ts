import { Module } from '@nestjs/common';

import { BotsDomainModule } from '@chatjar/server/bots/domain';
import { ChannelsModule } from '@chatjar/server/channels/feature';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { WebhooksDomainModule } from '@chatjar/server/webhooks/domain';

import { AddressPolicy } from './address-policy.service';
import { WebhookDispatcher } from './webhook-dispatcher.service';
import { WebhookSender } from './webhook-sender.service';
import { WebhookController } from './webhook.controller';
import { WebhookService } from './webhook.service';

@Module({
  imports: [
    BotsDomainModule,
    ChannelsModule,
    IdentityModule,
    WebhooksDomainModule,
  ],
  controllers: [WebhookController],
  providers: [AddressPolicy, WebhookDispatcher, WebhookSender, WebhookService],
})
export class WebhooksModule {}
