import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BotRepository } from './bot.repository';
import { BotEntity, BotSchema } from './bot.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: BotEntity.name, schema: BotSchema }]),
  ],
  providers: [BotRepository],
  exports: [BotRepository],
})
export class BotsDomainModule {}
