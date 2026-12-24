import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsMongoId,
  IsOptional,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import {
  CHANNEL_LIMITS,
  ChannelDraft,
  ChannelExceptionKeys,
  ChannelUpdate,
  DmDraft,
  ReadPosition,
} from '@chatjar/infra';

import { IsUsername } from '@chatjar/server/identity/feature';

const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

class ChannelNameDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @MaxLength(CHANNEL_LIMITS.NAME_LENGTH, {
    message: ChannelExceptionKeys.InvalidName,
  })
  @Matches(LETTER_OR_NUMBER, { message: ChannelExceptionKeys.InvalidName })
  name!: string;
}

export class ChannelUpdateDto extends ChannelNameDto implements ChannelUpdate {
  @IsOptional()
  @IsBoolean()
  isRestricted?: boolean;
}

export class ChannelDraftDto extends ChannelNameDto implements ChannelDraft {
  @IsBoolean()
  isRestricted!: boolean;
}

export class DmDraftDto implements DmDraft {
  @IsUsername()
  username!: string;
}

export class ChannelParamsDto {
  @IsMongoId()
  channelId!: string;
}

export class MemberParamsDto extends ChannelParamsDto {
  @IsMongoId()
  userId!: string;
}

export class ReadPositionDto implements ReadPosition {
  @IsInt()
  @Min(0)
  seq!: number;
}
