import { Transform } from 'class-transformer';
import { IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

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

export class UserParamsDto {
  @IsMongoId()
  userId!: string;
}
