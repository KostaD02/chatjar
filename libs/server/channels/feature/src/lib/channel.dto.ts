import { Transform } from 'class-transformer';
import { IsMongoId, Matches, MaxLength } from 'class-validator';

import {
  CHANNEL_LIMITS,
  ChannelDraft,
  ChannelExceptionKeys,
} from '@chatjar/infra';

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

export class ChannelDraftDto implements ChannelDraft {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @MaxLength(CHANNEL_LIMITS.NAME_LENGTH, {
    message: ChannelExceptionKeys.InvalidName,
  })
  @Matches(LETTER_OR_NUMBER, { message: ChannelExceptionKeys.InvalidName })
  name!: string;
}

export class ChannelParamsDto {
  @IsMongoId()
  channelId!: string;
}
