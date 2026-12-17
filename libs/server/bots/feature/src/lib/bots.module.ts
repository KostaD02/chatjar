import { Module } from '@nestjs/common';

import { BotsDomainModule } from '@chatjar/server/bots/domain';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { RealtimeDataAccessModule } from '@chatjar/server/realtime/data-access';
import { WebhooksDomainModule } from '@chatjar/server/webhooks/domain';

import { BotController } from './bot.controller';
import { BotService } from './bot.service';

@Module({
  imports: [
    BotsDomainModule,
    IdentityModule,
    RealtimeDataAccessModule,
    WebhooksDomainModule,
  ],
  controllers: [BotController],
  providers: [BotService],
})
export class BotsModule {}
