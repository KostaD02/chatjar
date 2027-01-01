import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import {
  WEBHOOK_EVENT_TYPES,
  WEBHOOK_LIMITS,
  WebhookDraft,
  WebhookEventType,
  WebhookExceptionKeys,
} from '@chatjar/infra';

export class WebhookDraftDto implements WebhookDraft {
  @ApiProperty({
    maxLength: WEBHOOK_LIMITS.URL_LENGTH,
    example: 'https://example.com/webhook',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(WEBHOOK_LIMITS.URL_LENGTH, {
    message: WebhookExceptionKeys.InvalidUrl,
  })
  url!: string;

  @ApiProperty({ enum: WEBHOOK_EVENT_TYPES, isArray: true })
  @IsArray()
  @ArrayNotEmpty({ message: WebhookExceptionKeys.NoEvents })
  @ArrayUnique()
  @IsIn(WEBHOOK_EVENT_TYPES, { each: true })
  events!: WebhookEventType[];

  @ApiProperty({
    type: [String],
    maxItems: WEBHOOK_LIMITS.CHANNELS,
    description: 'Empty means every channel',
    example: [],
  })
  @IsArray()
  @ArrayMaxSize(WEBHOOK_LIMITS.CHANNELS)
  @ArrayUnique()
  @IsMongoId({ each: true })
  channelIds!: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Sends what this bot can see. Without it, the webhook sends what you can see',
  })
  @IsOptional()
  @IsMongoId()
  botId: string | null = null;
}

export class WebhookParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  webhookId!: string;
}
