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
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MaxLength(SEARCH_LENGTH)
  search?: string;

  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class AccountQueryDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(/^[a-z0-9_]{1,20}$/)
  search!: string;
}

export class UserParamsDto {
  @IsMongoId()
  userId!: string;
}
