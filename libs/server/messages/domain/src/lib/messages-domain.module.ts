import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { MessageRepository } from './message.repository';
import { MessageEntity, MessageSchema } from './message.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MessageEntity.name, schema: MessageSchema },
    ]),
  ],
  providers: [MessageRepository],
  exports: [MessageRepository],
})
export class MessagesDomainModule {}
