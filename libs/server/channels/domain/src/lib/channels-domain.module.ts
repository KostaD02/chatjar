import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ChannelRepository } from './channel.repository';
import { ChannelEntity, ChannelSchema } from './channel.schema';
import { ReadPositionRepository } from './read-position.repository';
import { ReadPositionEntity, ReadPositionSchema } from './read-position.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ChannelEntity.name, schema: ChannelSchema },
      { name: ReadPositionEntity.name, schema: ReadPositionSchema },
    ]),
  ],
  providers: [ChannelRepository, ReadPositionRepository],
  exports: [ChannelRepository, ReadPositionRepository],
})
export class ChannelsDomainModule {}
