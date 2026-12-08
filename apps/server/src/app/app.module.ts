import { Module } from '@nestjs/common';

import { InfraCoreModule } from '@chatjar/server/infra/core';
import { InfraDataAccessModule } from '@chatjar/server/infra/data-access';

import { IdentityModule } from '@chatjar/server/identity/feature';
import { MessagesModule } from '@chatjar/server/messages/feature';
import { ModerationModule } from '@chatjar/server/moderation/feature';
import { RealtimeModule } from '@chatjar/server/realtime/feature';

@Module({
  imports: [
    InfraCoreModule,
    InfraDataAccessModule,
    IdentityModule,
    MessagesModule,
    ModerationModule,
    RealtimeModule,
  ],
})
export class AppModule {}
