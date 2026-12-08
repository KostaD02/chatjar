import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import {
  REPORT_LIMITS,
  ReportDraft,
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

export class ReportDraftDto implements ReportDraft {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(REPORT_LIMITS.REASON_LENGTH)
  reason!: string;
}

export class PageQueryDto {
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class ActorParamsDto {
  @IsMongoId()
  actorId!: string;
}

export class ReportParamsDto {
  @IsMongoId()
  reportId!: string;
}

export class MessageParamsDto {
  @IsMongoId()
  messageId!: string;
}
