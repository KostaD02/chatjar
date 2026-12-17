import { Transform } from 'class-transformer';
import { IsBoolean, IsMongoId, Matches, MaxLength } from 'class-validator';

import {
  CHANNEL_LIMITS,
  ChannelDraft,
  ChannelExceptionKeys,
  ChannelRename,
} from '@chatjar/infra';

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

export class ChannelRenameDto implements ChannelRename {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @MaxLength(CHANNEL_LIMITS.NAME_LENGTH, {
    message: ChannelExceptionKeys.InvalidName,
  })
  @Matches(LETTER_OR_NUMBER, { message: ChannelExceptionKeys.InvalidName })
  name!: string;
}

export class ChannelDraftDto extends ChannelRenameDto implements ChannelDraft {
  @IsBoolean()
  isRestricted!: boolean;
}

export class ChannelParamsDto {
  @IsMongoId()
  channelId!: string;
}

export class MemberParamsDto extends ChannelParamsDto {
  @IsMongoId()
  userId!: string;
}
