import {
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

import {
  RESTRICTION_LIMITS,
  RestrictionDraft,
  RestrictionType,
} from '@chatjar/infra';

export class RestrictionDraftDto implements RestrictionDraft {
  @IsIn(['mute', 'ban'])
  type!: RestrictionType;

  @ValidateIf(({ minutes }) => minutes !== null)
  @IsInt()
  @Min(1)
  @Max(RESTRICTION_LIMITS.MAX_MINUTES)
  minutes!: number | null;
}

export class RestrictionQueryDto {
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class ActorParamsDto {
  @IsMongoId()
  actorId!: string;
}

export class MessageParamsDto {
  @IsMongoId()
  messageId!: string;
}
