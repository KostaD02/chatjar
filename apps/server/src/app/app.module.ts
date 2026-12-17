import { Module } from '@nestjs/common';

import { InfraCoreModule } from '@chatjar/server/infra/core';
import { InfraDataAccessModule } from '@chatjar/server/infra/data-access';

import { BotsModule } from '@chatjar/server/bots/feature';
import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesModule } from '@chatjar/server/messages/feature';
import { ModerationModule } from '@chatjar/server/moderation/feature';
import { RealtimeModule } from '@chatjar/server/realtime/feature';
import { WebhooksModule } from '@chatjar/server/webhooks/feature';

@Module({
  imports: [
    InfraCoreModule,
    InfraDataAccessModule,
    BotsModule,
    IdentityModule,
    MessagesModule,
    ModerationModule,
    RealtimeModule,
    WebhooksModule,
  ],
})
export class AppModule {}
