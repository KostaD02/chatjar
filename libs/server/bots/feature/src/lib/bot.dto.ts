import { ApiProperty, PickType } from '@nestjs/swagger';

import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsMongoId,
  Matches,
} from 'class-validator';

import {
  API_SCOPES,
  ApiScope,
  BOT_NAME_PATTERN,
  BotDraft,
  BotExceptionKeys,
  BotUpdate,
} from '@chatjar/infra';

export class BotDraftDto implements BotDraft {
  @ApiProperty({
    description: 'Ends in `_bot`, at most 20 characters',
    example: 'echo_bot',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(BOT_NAME_PATTERN, { message: BotExceptionKeys.InvalidName })
  name!: string;

  @ApiProperty({ enum: API_SCOPES, isArray: true })
  @IsArray()
  @ArrayNotEmpty({ message: BotExceptionKeys.NoScopes })
  @ArrayUnique()
  @IsIn(API_SCOPES, { each: true })
  scopes!: ApiScope[];
}

export class BotUpdateDto
  extends PickType(BotDraftDto, ['scopes'])
  implements BotUpdate {}

export class BotParamsDto {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  @IsMongoId()
  botId!: string;
}
