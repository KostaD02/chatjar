import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiProperty({ maxLength: CHANNEL_LIMITS.NAME_LENGTH, example: 'Random' })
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
  @ApiPropertyOptional({ description: 'Left out, it stays as it is' })
  @IsOptional()
  @IsBoolean()
  isRestricted?: boolean;
}

export class ChannelDraftDto extends ChannelNameDto implements ChannelDraft {
  @ApiProperty({ description: 'Only its members can see it' })
  @IsBoolean()
  isRestricted!: boolean;
}

export class DmDraftDto implements DmDraft {
  @IsUsername()
  username!: string;
}

export class ChannelParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  channelId!: string;
}

export class MemberParamsDto extends ChannelParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  userId!: string;
}

export class ReadPositionDto implements ReadPosition {
  @ApiProperty({
    minimum: 0,
    description: 'The `seq` of the last message you read',
    example: 42,
  })
  @IsInt()
  @Min(0)
  seq!: number;
}
