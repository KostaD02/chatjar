import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { GuestRepository } from './guest.repository';
import { GuestEntity, GuestSchema } from './guest.schema';
import { SessionRepository } from './session.repository';
import { SessionEntity, SessionSchema } from './session.schema';
import { UserRepository } from './user.repository';
import { UserEntity, UserSchema } from './user.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GuestEntity.name, schema: GuestSchema },
      { name: SessionEntity.name, schema: SessionSchema },
      { name: UserEntity.name, schema: UserSchema },
    ]),
  ],
  providers: [GuestRepository, SessionRepository, UserRepository],
  exports: [GuestRepository, SessionRepository, UserRepository],
})
export class IdentityDomainModule {}
