import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { RestrictionRepository } from './restriction.repository';
import { RestrictionEntity, RestrictionSchema } from './restriction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: RestrictionEntity.name, schema: RestrictionSchema },
    ]),
  ],
  providers: [RestrictionRepository],
  exports: [RestrictionRepository],
})
export class ModerationDomainModule {}
