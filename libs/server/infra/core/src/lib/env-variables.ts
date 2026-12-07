import { plainToInstance, Type } from 'class-transformer';
import { IsInt, IsPort, Matches, Min, validateSync } from 'class-validator';

export class EnvVariables {
  @IsPort()
  PORT = '3000';

  @Matches(/^mongodb(\+srv)?:\/\/./)
  DATABASE_URL = 'mongodb://127.0.0.1:27019/chatjar?directConnection=true';

  @Matches(/^rediss?:\/\/./)
  REDIS_URL = 'redis://127.0.0.1:6380';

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

  if (invalid.length) {
    throw new Error(`Invalid environment variables: ${invalid.join(', ')}`);
  }

  return variables;
}
