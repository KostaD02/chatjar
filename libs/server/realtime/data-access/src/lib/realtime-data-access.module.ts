import { Module } from '@nestjs/common';

import { RealtimeBus } from './realtime-bus.service';

@Module({
  providers: [RealtimeBus],
  exports: [RealtimeBus],
})
export class RealtimeDataAccessModule {}
