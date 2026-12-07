import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EnvVariables } from './env-variables';

@Injectable()
export class EnvironmentService {
  constructor(private readonly config: ConfigService<EnvVariables, true>) {}

  get<K extends keyof EnvVariables>(key: K): EnvVariables[K] {
    return this.config.get(key, { infer: true });
  }
}
