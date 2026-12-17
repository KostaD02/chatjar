import { randomUUID } from 'node:crypto';

import {
  BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  REDIS_CLIENT,
  type RedisClient,
} from '@chatjar/server/infra/data-access';

export const PRESENCE_INTERVAL_MS = 5_000;

const PRESENCE_TTL_MS = PRESENCE_INTERVAL_MS * 4;
const SERVERS_KEY = 'presence:servers';

const toKey = (serverId: string): string => `presence:server:${serverId}`;

@Injectable()
export class PresenceService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(PresenceService.name);
  private readonly serverId = randomUUID();

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {}

  async beforeApplicationShutdown(): Promise<void> {
    try {
      await this.redis
        .multi()
        .del(toKey(this.serverId))
        .sRem(SERVERS_KEY, this.serverId)
        .exec();
    } catch (error) {
      this.logger.error(error);
    }
  }

  // * Takes everyone connected to this server, returns how many are online on all of them
  async update(actorIds: string[]): Promise<number> {
    const key = toKey(this.serverId);
    const transaction = this.redis.multi().del(key);

    if (actorIds.length) {
      // * A crashed server can't remove its own people, so they expire
      transaction.sAdd(key, actorIds).pExpire(key, PRESENCE_TTL_MS);
    }

    await transaction
      .sAdd(SERVERS_KEY, this.serverId)
      .pExpire(SERVERS_KEY, PRESENCE_TTL_MS)
      .exec();

    const serverIds = await this.redis.sMembers(SERVERS_KEY);
    const online = await this.redis.sUnion([key, ...serverIds.map(toKey)]);

    return online.length;
  }
}
