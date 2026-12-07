import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsObject,
  IsInt,
  IsMongoId,
  IsOptional,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  MESSAGE_LIMITS,
  MessageDraft,
  MessageExceptionKeys,
} from '@chatjar/infra';

const VISIBLE_CHARACTER = /[^\s\p{Cc}\p{Cf}]/u;

export class TextContentDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(MESSAGE_LIMITS.TEXT_LENGTH, {
    message: MessageExceptionKeys.TooLong,
  })
  @Matches(VISIBLE_CHARACTER, { message: MessageExceptionKeys.Empty })
  text!: string;
}

export class MessageDraftDto implements MessageDraft {
  @Equals('text', { message: MessageExceptionKeys.UnsupportedKind })
  kind!: 'text';

  @IsObject()
  @ValidateNested()
  @Type(() => TextContentDto)
  content!: TextContentDto;
}

export class ChannelParamsDto {
  @IsMongoId()
  channelId!: string;
}

export class MessageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;
}
