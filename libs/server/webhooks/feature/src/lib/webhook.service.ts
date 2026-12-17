import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ApiScope,
  BotExceptionKeys,
  CreatedWebhook,
  ErrorKey,
  ExceptionStatusKeys,
  Webhook,
  WEBHOOK_LIMITS,
  WebhookDraft,
  WebhookEventType,
  WebhookExceptionKeys,
} from '@chatjar/infra';

import {
  EncryptionService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import {
  LockService,
  RateLimitService,
} from '@chatjar/server/infra/data-access';

import { BotDocument, BotRepository } from '@chatjar/server/bots/domain';
import { ChannelService } from '@chatjar/server/channels/feature';
import { ActorService, ActorSession } from '@chatjar/server/identity/feature';
import {
  WebhookDocument,
  WebhookOutbox,
  WebhookRepository,
} from '@chatjar/server/webhooks/domain';

import { AddressPolicy } from './address-policy.service';
import { createSecret } from './signature';

const TESTS_PER_MINUTE = 10;

const BOT_SCOPES: Partial<Record<WebhookEventType, ApiScope>> = {
  'message.created': 'messages:read',
  'dm.opened': 'channels:read',
};

@Injectable()
export class WebhookService {
  constructor(
    private readonly webhookRepository: WebhookRepository,
    private readonly outbox: WebhookOutbox,
    private readonly botRepository: BotRepository,
    private readonly actorService: ActorService,
    private readonly channelService: ChannelService,
    private readonly addressPolicy: AddressPolicy,
    private readonly encryptionService: EncryptionService,
    private readonly lockService: LockService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async list(ownerId: string): Promise<Webhook[]> {
    const webhooks = await this.webhookRepository.findByOwner(ownerId);
    const actors = await this.actorService.findAccounts([
      ...new Set(webhooks.map(({ actorId }) => actorId)),
    ]);

    return webhooks.flatMap((webhook) => {
      const actor = actors.find(({ id }) => id === webhook.actorId);

      return actor ? [this.toWebhook(webhook, actor)] : [];
    });
  }

  // * Requests sent at once would all count the same webhooks and pass the limit
  create(session: ActorSession, draft: WebhookDraft): Promise<CreatedWebhook> {
    return this.lockService.run(`webhooks:${session.actor.id}`, () =>
      this.createWithinLimit(session, draft),
    );
  }

  async test(ownerId: string, id: string): Promise<void> {
    if (!(await this.webhookRepository.exists(id, ownerId))) {
      return this.throwNotFound();
    }

    const isAllowed = await this.rateLimitService.consume(
      `webhook-tests:${ownerId}`,
      TESTS_PER_MINUTE,
      60,
    );

    if (!isAllowed) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'Too many tests, try again in a minute',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }

    await this.outbox.ping(id);
  }

  async enable(ownerId: string, id: string): Promise<void> {
    if (!(await this.webhookRepository.enable(id, ownerId))) {
      this.throwNotFound();
    }
  }

  async delete(ownerId: string, id: string): Promise<void> {
    if (!(await this.webhookRepository.delete(id, ownerId))) {
      this.throwNotFound();
    }
  }

  private async createWithinLimit(
    session: ActorSession,
    { url, events, channelIds, botId }: WebhookDraft,
  ): Promise<CreatedWebhook> {
    const ownerId = session.actor.id;

    await this.assertWithinLimit(ownerId);
    this.assertAllowedUrl(url);

    const bot = botId ? await this.findBot(ownerId, botId) : null;
    const viewer = bot
      ? {
          actor: { kind: 'bot' as const, id: bot.id, name: bot.name },
          isAdmin: false,
        }
      : session;

    this.assertAllowedEvents(events, viewer.isAdmin, bot);
    await Promise.all(
      channelIds.map((id) => this.channelService.assertVisible(id, viewer)),
    );

    const secret = createSecret();
    const webhook = await this.webhookRepository.create({
      ownerId,
      actorId: viewer.actor.id,
      isAdmin: viewer.isAdmin,
      url,
      encryptedSecret: this.encryptionService.encrypt(secret),
      events,
      channelIds,
    });

    return { webhook: this.toWebhook(webhook, viewer.actor), secret };
  }

  private async assertWithinLimit(ownerId: string): Promise<void> {
    const owned = await this.webhookRepository.findByOwner(ownerId);

    if (owned.length >= WEBHOOK_LIMITS.PER_USER) {
      this.throwForbidden(
        'You already have the most webhooks one person can have',
        WebhookExceptionKeys.TooMany,
      );
    }
  }

  // * Plain HTTP would show messages to everyone on the way
  private assertAllowedUrl(text: string): void {
    const url = URL.canParse(text) ? new URL(text) : null;
    const isSecure =
      url?.protocol === 'https:' ||
      (url?.protocol === 'http:' && this.addressPolicy.isTrustedHost(url));

    if (!url || !isSecure || url.username || url.password) {
      return this.throwBadRequest(
        'Use an https address without a username or password',
        WebhookExceptionKeys.InvalidUrl,
      );
    }

    if (this.addressPolicy.isPrivate(url)) {
      this.throwBadRequest(
        'This address is in a private network',
        WebhookExceptionKeys.PrivateAddress,
      );
    }
  }

  private assertAllowedEvents(
    events: WebhookEventType[],
    isAdmin: boolean,
    bot: BotDocument | null,
  ): void {
    if (events.includes('user.joined') && !isAdmin) {
      this.throwForbidden(
        'Only admins can see who joins',
        WebhookExceptionKeys.AdminsOnly,
      );
    }

    const missing = events
      .map((event) => BOT_SCOPES[event])
      .find((scope) => bot && scope && !bot.scopes.includes(scope));

    if (missing) {
      this.throwForbidden(
        `The bot needs the ${missing} scope`,
        BotExceptionKeys.MissingScope,
      );
    }
  }

  private async findBot(ownerId: string, id: string): Promise<BotDocument> {
    const bot = await this.botRepository.findById(id);

    return bot?.ownerId === ownerId
      ? bot
      : this.exceptionService.throw(
          ExceptionStatusKeys.NotFound,
          'Bot not found',
          [BotExceptionKeys.NotFound],
        );
  }

  private throwBadRequest(message: string, errorKey: ErrorKey): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.BadRequest,
      message,
      [errorKey],
    );
  }

  private throwForbidden(message: string, errorKey: ErrorKey): never {
    return this.exceptionService.throw(ExceptionStatusKeys.Forbidden, message, [
      errorKey,
    ]);
  }

  private throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Webhook not found',
      [WebhookExceptionKeys.NotFound],
    );
  }

  private toWebhook(
    {
      id,
      url,
      events,
      channelIds,
      isActive,
      lastDeliveredAt,
      lastFailure,
      createdAt,
    }: WebhookDocument,
    actor: ActorRef,
  ): Webhook {
    return {
      id,
      url,
      actor,
      events,
      channelIds,
      isActive,
      lastDeliveredAt: lastDeliveredAt?.toISOString() ?? null,
      lastFailure: lastFailure && {
        reason: lastFailure.reason,
        statusCode: lastFailure.statusCode ?? null,
        failedAt: lastFailure.failedAt.toISOString(),
      },
      createdAt: createdAt.toISOString(),
    };
  }
}
