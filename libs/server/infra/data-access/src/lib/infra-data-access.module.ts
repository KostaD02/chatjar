import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { EnvironmentService } from '@chatjar/server/infra/core';

import { LockService } from './lock.service';
import { RateLimitService } from './rate-limit.service';
import {
  REDIS_CLIENT,
  type RedisClient,
  redisProvider,
} from './redis.provider';

@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [EnvironmentService],
      useFactory: (env: EnvironmentService) => ({
        uri: env.get('DATABASE_URL'),
        serverSelectionTimeoutMS: 5000,
      }),
    }),
  ],
  providers: [redisProvider, LockService, RateLimitService],
  exports: [REDIS_CLIENT, LockService, RateLimitService],
})
export class InfraDataAccessModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {}

  async onApplicationShutdown(): Promise<void> {
    if (this.redis.isOpen) {
      await this.redis.close();
    }
  }
}
