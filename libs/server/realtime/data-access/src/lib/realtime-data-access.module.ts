import { Module } from '@nestjs/common';

import { PresenceService } from './presence.service';
import { RealtimeBus } from './realtime-bus.service';

@Module({
  providers: [PresenceService, RealtimeBus],
  exports: [PresenceService, RealtimeBus],
})
export class RealtimeDataAccessModule {}
