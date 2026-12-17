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
} from '@chatjar/infra';

export class BotDraftDto implements BotDraft {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(BOT_NAME_PATTERN, { message: BotExceptionKeys.InvalidName })
  name!: string;

  @IsArray()
  @ArrayNotEmpty({ message: BotExceptionKeys.NoScopes })
  @ArrayUnique()
  @IsIn(API_SCOPES, { each: true })
  scopes!: ApiScope[];
}

export class BotParamsDto {
  @IsMongoId()
  botId!: string;
}
