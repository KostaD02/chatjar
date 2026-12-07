import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GuestRepository } from './guest.repository';
import { GuestEntity, GuestSchema } from './guest.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GuestEntity.name, schema: GuestSchema },
    ]),
  ],
  providers: [GuestRepository],
  exports: [GuestRepository],
})
export class IdentityDomainModule {}
