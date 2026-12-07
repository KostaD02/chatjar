import { Module } from '@nestjs/common';

import { InfraCoreModule } from '@chatjar/server/infra/core';
import { InfraDataAccessModule } from '@chatjar/server/infra/data-access';

import { IdentityModule } from '@chatjar/server/identity/feature';

@Module({
  imports: [InfraCoreModule, InfraDataAccessModule, IdentityModule],
})
export class AppModule {}
