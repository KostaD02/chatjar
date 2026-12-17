import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsPort,
  IsString,
  Matches,
  Min,
  validateSync,
} from 'class-validator';

const DEV_ENCRYPTION_KEY = '0'.repeat(64);

const toBoolean = (value: unknown): unknown =>
  new Map<unknown, boolean>([
    ['true', true],
    ['false', false],
  ]).get(value) ?? value;

export class EnvVariables {
  @IsPort()
  PORT = '3000';

  @Matches(/^mongodb(\+srv)?:\/\/./)
  DATABASE_URL = 'mongodb://127.0.0.1:27019/chatjar?directConnection=true';

  @Matches(/^rediss?:\/\/./)
  REDIS_URL = 'redis://127.0.0.1:6380';

  @Matches(/^[0-9a-f]{64}$/i)
  ENCRYPTION_KEY = DEV_ENCRYPTION_KEY;

  @IsString()
  WEBHOOK_ALLOWED_HOSTS = '';

  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  ALLOW_GUESTS = true;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  GUESTS_PER_MINUTE = 60;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  SIGN_UPS_PER_MINUTE = 20;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  GUEST_MESSAGES_PER_MINUTE = 300;
}

export function validateEnv(env: Record<string, unknown>): EnvVariables {
  const variables = plainToInstance(EnvVariables, env, {
    exposeDefaultValues: true,
  });
  const invalid = validateSync(variables).map(({ property }) => property);

  if (
    env['NODE_ENV'] === 'production' &&
    variables.ENCRYPTION_KEY === DEV_ENCRYPTION_KEY
  ) {
    invalid.push('ENCRYPTION_KEY');
  }

  if (invalid.length) {
    throw new Error(`Invalid environment variables: ${invalid.join(', ')}`);
  }

  return variables;
}
