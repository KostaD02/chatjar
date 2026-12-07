import { Type } from 'class-transformer';
import {
  Equals,
  IsObject,
  IsMongoId,
  Length,
  ValidateNested,
} from 'class-validator';

import { MESSAGE_LIMITS, SendMessageFrame } from '@chatjar/infra';

import { MessageDraftDto } from '@chatjar/server/messages/feature';

export class SendMessageFrameDto implements SendMessageFrame {
  @Equals('message.send')
  type!: 'message.send';

  @IsMongoId()
  channelId!: string;

  @Length(1, MESSAGE_LIMITS.NONCE_LENGTH)
  nonce!: string;

  @IsObject()
  @ValidateNested()
  @Type(() => MessageDraftDto)
  message!: MessageDraftDto;
}
