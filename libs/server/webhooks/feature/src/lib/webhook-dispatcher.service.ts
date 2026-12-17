import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';

import { exhaustMap, merge, Subject, takeUntil, timer } from 'rxjs';

import { EncryptionService } from '@chatjar/server/infra/core';

import { ActorService } from '@chatjar/server/identity/feature';
import {
  DeliveryDocument,
  DeliveryRepository,
  WebhookDocument,
  WebhookOutbox,
  WebhookRepository,
} from '@chatjar/server/webhooks/domain';

import { SendFailure, WebhookSender } from './webhook-sender.service';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

const POLL_MS = SECOND;
const MAX_PARALLEL = 20;
const TIMEOUT_PAUSE_MS = MINUTE;
const RETRY_DELAYS_MS = [30 * SECOND, 2 * MINUTE, 10 * MINUTE, HOUR, 3 * HOUR];
const GIVE_UP_AFTER_MS = RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay);

@Injectable()
export class WebhookDispatcher
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(WebhookDispatcher.name);
  private readonly shutdown$ = new Subject<void>();
  private readonly finished$ = new Subject<void>();
  // * One event at a time for each webhook, so a slow one can't hold up others
  private readonly running = new Map<string, Promise<void>>();
  // * Receivers that hang would take every place, so they have to wait
  private readonly pausedUntil = new Map<string, number>();

  constructor(
    private readonly webhookRepository: WebhookRepository,
    private readonly deliveryRepository: DeliveryRepository,
    private readonly outbox: WebhookOutbox,
    private readonly actorService: ActorService,
    private readonly encryptionService: EncryptionService,
    private readonly sender: WebhookSender,
  ) {}

  onApplicationBootstrap(): void {
    merge(timer(0, POLL_MS), this.outbox.added$, this.finished$)
      .pipe(
        exhaustMap(() => this.startWaiting()),
        takeUntil(this.shutdown$),
      )
      .subscribe();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.shutdown$.next();
    await Promise.all(this.running.values());
  }

  private async startWaiting(): Promise<void> {
    try {
      while (this.running.size < MAX_PARALLEL) {
        const delivery = await this.deliveryRepository.claim(this.getBusyIds());

        if (!delivery) {
          return;
        }

        this.running.set(delivery.webhookId, this.run(delivery));
      }
    } catch (error) {
      this.logError(error);
    }
  }

  private getBusyIds(): string[] {
    this.pausedUntil.forEach((until, id) => {
      if (until <= Date.now()) {
        this.pausedUntil.delete(id);
      }
    });

    return [...this.running.keys(), ...this.pausedUntil.keys()];
  }

  private async run(delivery: DeliveryDocument): Promise<void> {
    try {
      await this.deliver(delivery);
    } catch (error) {
      this.logError(error);
    } finally {
      this.running.delete(delivery.webhookId);
      this.finished$.next();
    }
  }

  private async deliver(delivery: DeliveryDocument): Promise<void> {
    const webhook = await this.webhookRepository.findWithSecret(
      delivery.webhookId,
    );

    if (
      !webhook?.isActive ||
      (await this.actorService.findBan(webhook.actorId, webhook.ownerId))
    ) {
      await this.deliveryRepository.delete(delivery.id);
      return;
    }

    const failure = await this.send(webhook, delivery);

    if (failure) {
      await this.handleFailure(delivery, failure);
      return;
    }

    await this.deliveryRepository.delete(delivery.id);
    await this.webhookRepository.markDelivered(webhook.id);
  }

  private async send(
    { url, encryptedSecret }: WebhookDocument,
    { eventId, body }: DeliveryDocument,
  ): Promise<SendFailure | null> {
    try {
      return await this.sender.send({
        url,
        secret: this.encryptionService.decrypt(encryptedSecret),
        eventId,
        body,
      });
    } catch (error) {
      this.logError(error);

      return { reason: 'unreachable', statusCode: null };
    }
  }

  private async handleFailure(
    { id, webhookId, attempts }: DeliveryDocument,
    failure: SendFailure,
  ): Promise<void> {
    const delay = RETRY_DELAYS_MS[attempts - 1];

    await this.webhookRepository.markFailed(webhookId, {
      ...failure,
      failedAt: new Date(),
    });
    await this.webhookRepository.disableIfFailingSince(
      webhookId,
      new Date(Date.now() - GIVE_UP_AFTER_MS),
    );

    if (failure.reason === 'timeout') {
      this.pausedUntil.set(webhookId, Date.now() + TIMEOUT_PAUSE_MS);
    }

    if (delay) {
      await this.deliveryRepository.postpone(id, new Date(Date.now() + delay));
      return;
    }

    await this.deliveryRepository.delete(id);
  }

  private logError(error: unknown): void {
    this.logger.error(error instanceof Error ? error.stack : error);
  }
}
