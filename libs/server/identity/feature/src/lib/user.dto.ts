import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { Transform } from 'class-transformer';
import {
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const SEARCH_LENGTH = 20;

export class UserQueryDto {
  @ApiPropertyOptional({ description: 'The start of a username' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MaxLength(SEARCH_LENGTH)
  search?: string;

  @ApiPropertyOptional({
    description: 'The ID of the last item you have, to load older ones',
  })
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class AccountQueryDto {
  @ApiProperty({ description: 'The start of a name', example: 'nin' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(/^[a-z0-9_]{1,20}$/)
  search!: string;
}

export class UserParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  userId!: string;
}
