import { Inject, Injectable, Logger } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { REDIS_CLIENT, type RedisClient } from './redis.provider';

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: RedisClient,
    private readonly exceptionService: ExceptionService,
  ) {}

  async consume(
    name: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const window = Math.floor(Date.now() / 1000 / windowSeconds);
    const key = `rate:${name}:${window}`;

    try {
      const [count] = await this.redis
        .multi()
        .incr(key)
        .expire(key, windowSeconds)
        .execTyped();

      return count <= limit;
    } catch (error) {
      this.logger.error(error);

      return this.exceptionService.throw(
        ExceptionStatusKeys.ServiceUnavailable,
        'Rate limiting is unavailable',
        [ExceptionStatusKeys.ServiceUnavailable],
      );
    }
  }
}
