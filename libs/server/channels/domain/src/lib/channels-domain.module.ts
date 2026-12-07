import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ChannelRepository } from './channel.repository';
import { ChannelEntity, ChannelSchema } from './channel.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ChannelEntity.name, schema: ChannelSchema },
    ]),
  ],
  providers: [ChannelRepository],
  exports: [ChannelRepository],
})
export class ChannelsDomainModule {}
