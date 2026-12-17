import { Inject, Injectable, Logger } from '@nestjs/common';

import { ExceptionStatusKeys } from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { REDIS_CLIENT, type RedisClient } from './redis.provider';

const EXPIRES_IN_MS = 10_000;

@Injectable()
export class LockService {
  private readonly logger = new Logger(LockService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: RedisClient,
    private readonly exceptionService: ExceptionService,
  ) {}

  // * One task at a time for each name on all servers, others are refused
  async run<T>(name: string, task: () => Promise<T>): Promise<T> {
    const key = `lock:${name}`;

    if (!(await this.acquire(key))) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'The previous request is still running',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }

    try {
      return await task();
    } finally {
      await this.release(key);
    }
  }

  private async acquire(key: string): Promise<boolean> {
    try {
      const reply = await this.redis.set(key, '1', {
        condition: 'NX',
        expiration: { type: 'PX', value: EXPIRES_IN_MS },
      });

      return reply === 'OK';
    } catch (error) {
      this.logger.error(error);

      return this.exceptionService.throw(
        ExceptionStatusKeys.ServiceUnavailable,
        'Locking is unavailable',
        [ExceptionStatusKeys.ServiceUnavailable],
      );
    }
  }

  // * The task is already done, and the lock expires on its own
  private async release(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.error(error);
    }
  }
}
