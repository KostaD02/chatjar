import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiProperty({ enum: ['mute', 'ban'] })
  @IsIn(['mute', 'ban'])
  type!: RestrictionType;

  @ApiProperty({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: RESTRICTION_LIMITS.MAX_MINUTES,
    description: 'Null lasts until an admin lifts it',
    example: 10,
  })
  @ValidateIf(({ minutes }) => minutes !== null)
  @IsInt()
  @Min(1)
  @Max(RESTRICTION_LIMITS.MAX_MINUTES)
  minutes!: number | null;
}

export class ReportDraftDto implements ReportDraft {
  @ApiProperty({
    maxLength: REPORT_LIMITS.REASON_LENGTH,
    description: 'Can be empty',
    example: 'Spam',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(REPORT_LIMITS.REASON_LENGTH)
  reason!: string;
}

export class PageQueryDto {
  @ApiPropertyOptional({
    description: 'The ID of the last item you have, to load older ones',
  })
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class ActorParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  actorId!: string;
}

export class ReportParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  reportId!: string;
}

export class MessageParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  messageId!: string;
}
