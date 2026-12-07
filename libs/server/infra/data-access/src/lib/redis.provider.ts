import { FactoryProvider, Logger } from '@nestjs/common';

import { createClient } from 'redis';

import { EnvironmentService } from '@chatjar/server/infra/core';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

const createRedisClient = (url: string) =>
  createClient({ url, disableOfflineQueue: true });

export type RedisClient = ReturnType<typeof createRedisClient>;

export const redisProvider: FactoryProvider<Promise<RedisClient>> = {
  provide: REDIS_CLIENT,
  inject: [EnvironmentService],
  useFactory: async (env: EnvironmentService) => {
    const logger = new Logger('Redis');
    const client = createRedisClient(env.get('REDIS_URL'));

    client.on('error', (error: Error) => logger.error(error.message));
    await client.connect();

    return client;
  },
};
