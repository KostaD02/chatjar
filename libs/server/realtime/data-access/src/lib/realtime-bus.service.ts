import { randomUUID } from 'node:crypto';

import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';

import { Subject } from 'rxjs';

import { ChatEvent } from '@chatjar/infra';

import {
  REDIS_CLIENT,
  type RedisClient,
} from '@chatjar/server/infra/data-access';

const REDIS_CHANNEL = 'chatjar:realtime';

type Draft<T> = T extends ChatEvent
  ? Pick<T, 'type' | 'channelId' | 'data'>
  : never;

export type ChatEventDraft = Draft<ChatEvent>;

export interface Audience {
  actorIds: string[];
  includesAdmins: boolean;
}

export interface EventSignal {
  type: 'event';
  event: ChatEvent;
  audience: Audience | null;
  isInverted?: boolean;
}

export type RealtimeSignal =
  | EventSignal
  | { type: 'disconnect' | 'refresh'; ids: string[] };

@Injectable()
export class RealtimeBus implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RealtimeBus.name);
  private readonly signals = new Subject<RealtimeSignal>();
  // * Redis refuses other commands on a subscribed connection
  private readonly subscriber: RedisClient;

  readonly signals$ = this.signals.asObservable();

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {
    this.subscriber = redis.duplicate();
  }

  async onModuleInit(): Promise<void> {
    this.subscriber.on('error', (error: Error) =>
      this.logger.error(error.message),
    );
    await this.subscriber.connect();
    await this.subscriber.subscribe(REDIS_CHANNEL, (signal) =>
      this.signals.next(JSON.parse(signal) as RealtimeSignal),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.subscriber.isOpen) {
      await this.subscriber.close();
    }
  }

  emit(draft: ChatEventDraft, audience: Audience | null): Promise<void> {
    return this.publish(this.toSignal(draft, audience));
  }

  emitToOthers(draft: ChatEventDraft, audience: Audience): Promise<void> {
    return this.publish({
      ...this.toSignal(draft, audience),
      isInverted: true,
    });
  }

  disconnect(ids: string[]): Promise<void> {
    return this.publish({ type: 'disconnect', ids });
  }

  refresh(actorIds: string[]): Promise<void> {
    return this.publish({ type: 'refresh', ids: actorIds });
  }

  private toSignal(
    draft: ChatEventDraft,
    audience: Audience | null,
  ): EventSignal {
    return {
      type: 'event',
      event: {
        id: randomUUID(),
        version: 1,
        occurredAt: new Date().toISOString(),
        ...draft,
      },
      audience,
    };
  }

  // * The change is already saved, so a failed broadcast must not fail the request
  private async publish(signal: RealtimeSignal): Promise<void> {
    try {
      await this.redis.publish(REDIS_CHANNEL, JSON.stringify(signal));
    } catch (error) {
      this.logger.error(error);
    }
  }
}
