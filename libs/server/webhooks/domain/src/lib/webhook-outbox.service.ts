import { randomUUID } from 'node:crypto';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { Subject } from 'rxjs';

import { PingEvent, WebhookEvent } from '@chatjar/infra';

import { EncryptionService } from '@chatjar/server/infra/core';

import { Audience } from '@chatjar/server/realtime/data-access';

import { DeliveryRepository } from './delivery.repository';
import { WebhookRepository } from './webhook.repository';

type Draft<T> = T extends WebhookEvent
  ? Pick<T, 'type' | 'channelId' | 'data'>
  : never;

export type WebhookEventDraft = Draft<Exclude<WebhookEvent, PingEvent>>;

@Injectable()
export class WebhookOutbox implements OnModuleInit {
  private readonly logger = new Logger(WebhookOutbox.name);
  private readonly added = new Subject<void>();

  readonly added$ = this.added.asObservable();

  constructor(
    private readonly webhookRepository: WebhookRepository,
    private readonly deliveryRepository: DeliveryRepository,
    private readonly encryptionService: EncryptionService,
  ) {}

  onModuleInit(): Promise<void> {
    return this.deliveryRepository.encryptPlain((body) =>
      this.encryptionService.encrypt(body as string),
    );
  }

  // * The change is already saved, so a failure here must not fail the request
  async add(
    draft: WebhookEventDraft,
    audience: Audience | null,
  ): Promise<void> {
    try {
      const webhooks = await this.webhookRepository.findListeners(
        draft.type,
        draft.channelId,
        audience,
      );

      if (webhooks.length) {
        await this.save(
          webhooks.map(({ id }) => id),
          draft,
        );
      }
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : error);
    }
  }

  ping(webhookId: string): Promise<void> {
    return this.save([webhookId], { type: 'ping', channelId: null, data: {} });
  }

  private async save(
    webhookIds: string[],
    draft: Draft<WebhookEvent>,
  ): Promise<void> {
    const event: WebhookEvent = {
      id: randomUUID(),
      version: 1,
      occurredAt: new Date().toISOString(),
      ...draft,
    };

    await this.deliveryRepository.create(
      webhookIds,
      event.id,
      this.encryptionService.encryptJson(event),
    );
    this.added.next();
  }
}
