import { Module } from '@nestjs/common';

import { InfraCoreModule } from '@chatjar/server/infra/core';

@Module({
  imports: [InfraCoreModule],
})
export class AppModule {}
