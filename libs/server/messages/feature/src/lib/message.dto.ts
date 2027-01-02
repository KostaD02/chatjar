import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger';

import { Transform, Type } from 'class-transformer';
import {
  Allow,
  Equals,
  IsObject,
  IsInt,
  IsMongoId,
  IsOptional,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  MESSAGE_LIMITS,
  MessageDraft,
  MessageExceptionKeys,
  MessageUpdate,
} from '@chatjar/infra';

const VISIBLE_CHARACTER = /[^\s\p{Cc}\p{Cf}]/u;

@ApiSchema({ name: 'TextContent' })
export class TextContentDto {
  @ApiProperty({
    maxLength: MESSAGE_LIMITS.TEXT_LENGTH,
    example: 'Hello everyone',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(MESSAGE_LIMITS.TEXT_LENGTH, {
    message: MessageExceptionKeys.TooLong,
  })
  @Matches(VISIBLE_CHARACTER, { message: MessageExceptionKeys.Empty })
  text!: string;
}

export class MessageDraftDto implements MessageDraft {
  @ApiProperty({ enum: ['text'] })
  @Equals('text', { message: MessageExceptionKeys.UnsupportedKind })
  kind!: 'text';

  @ApiProperty()
  @IsObject()
  @ValidateNested()
  @Type(() => TextContentDto)
  content!: TextContentDto;
}

@ApiSchema({ name: 'NewMessage' })
export class NewMessageDto extends MessageDraftDto {
  @ApiPropertyOptional({
    minLength: 1,
    maxLength: MESSAGE_LIMITS.NONCE_LENGTH,
    description:
      'Your own id for the message. Sending the same one again returns the first message instead of a copy.',
    example: 'reply-41',
    type: String,
  })
  @IsOptional()
  @Length(1, MESSAGE_LIMITS.NONCE_LENGTH)
  nonce?: string | null;
}

@ApiSchema({ name: 'NewImage' })
export class NewImageDto {
  @ApiProperty({
    type: String,
    format: 'binary',
    description: 'PNG, JPEG, WebP or GIF, up to 5 MB',
  })
  @Allow()
  image?: unknown;

  @ApiPropertyOptional({
    maxLength: MESSAGE_LIMITS.TEXT_LENGTH,
    description: 'Shown below the image',
    example: 'Our new office',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(MESSAGE_LIMITS.TEXT_LENGTH, {
    message: MessageExceptionKeys.TooLong,
  })
  text?: string;

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: MESSAGE_LIMITS.NONCE_LENGTH,
    description: 'Your own id for the message, like for text messages',
    example: 'photo-7',
  })
  @IsOptional()
  @Length(1, MESSAGE_LIMITS.NONCE_LENGTH)
  nonce?: string;
}

@ApiSchema({ name: 'MessageUpdate' })
export class MessageUpdateDto implements MessageUpdate {
  @ApiProperty()
  @IsObject()
  @ValidateNested()
  @Type(() => TextContentDto)
  content!: TextContentDto;
}

export class ChannelParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  channelId!: string;
}

export class MessageParamsDto extends ChannelParamsDto {
  @ApiProperty({ example: '6b2397654dc85ab9a74ebadb' })
  @IsMongoId()
  messageId!: string;
}

export class MessageQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    description: 'Only messages with a lower `seq`, to load older ones',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  before?: number;
}
