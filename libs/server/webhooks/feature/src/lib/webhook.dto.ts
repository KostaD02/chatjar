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
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(WEBHOOK_LIMITS.URL_LENGTH, {
    message: WebhookExceptionKeys.InvalidUrl,
  })
  url!: string;

  @IsArray()
  @ArrayNotEmpty({ message: WebhookExceptionKeys.NoEvents })
  @ArrayUnique()
  @IsIn(WEBHOOK_EVENT_TYPES, { each: true })
  events!: WebhookEventType[];

  @IsArray()
  @ArrayMaxSize(WEBHOOK_LIMITS.CHANNELS)
  @ArrayUnique()
  @IsMongoId({ each: true })
  channelIds!: string[];

  @IsOptional()
  @IsMongoId()
  botId: string | null = null;
}

export class WebhookParamsDto {
  @IsMongoId()
  webhookId!: string;
}
