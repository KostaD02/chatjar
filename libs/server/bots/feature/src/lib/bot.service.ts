import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ApiKey,
  Bot,
  BOT_LIMITS,
  BotDraft,
  BotExceptionKeys,
  CreatedBot,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { LockService } from '@chatjar/server/infra/data-access';

import { BotDocument, BotRepository } from '@chatjar/server/bots/domain';
import { createToken, hashToken } from '@chatjar/server/identity/core';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookRepository } from '@chatjar/server/webhooks/domain';

@Injectable()
export class BotService {
  constructor(
    private readonly botRepository: BotRepository,
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
    private readonly lockService: LockService,
    private readonly realtimeBus: RealtimeBus,
    private readonly webhookRepository: WebhookRepository,
  ) {}

  async list(ownerId: string): Promise<Bot[]> {
    const bots = await this.botRepository.findByOwner(ownerId);

    return bots.map((bot) => this.toBot(bot));
  }

  // * Requests sent at once would all count the same bots and pass the limit
  create(ownerId: string, draft: BotDraft): Promise<CreatedBot> {
    return this.lockService.run(`bots:${ownerId}`, () =>
      this.createWithinLimit(ownerId, draft),
    );
  }

  async replaceKey(ownerId: string, id: string): Promise<ApiKey> {
    const apiKey = this.createKey();

    if (
      !(await this.botRepository.replaceKey(id, ownerId, hashToken(apiKey)))
    ) {
      return this.throwNotFound();
    }

    await this.realtimeBus.disconnect([id]);

    return { apiKey };
  }

  async delete(ownerId: string, id: string): Promise<void> {
    if (!(await this.botRepository.delete(id, ownerId))) {
      return this.throwNotFound();
    }

    await this.webhookRepository.deleteByActor(id);
    await this.realtimeBus.disconnect([id]);
  }

  async findOwner(id: string): Promise<ActorRef> {
    const bot = await this.botRepository.findById(id);
    const owner = bot && (await this.actorService.find(bot.ownerId));

    return owner?.actor ?? this.throwNotFound();
  }

  private async createWithinLimit(
    ownerId: string,
    { name, scopes }: BotDraft,
  ): Promise<CreatedBot> {
    const owned = await this.botRepository.findByOwner(ownerId);

    if (owned.length >= BOT_LIMITS.PER_USER) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'You already have the most bots one person can have',
        [BotExceptionKeys.TooMany],
      );
    }

    const apiKey = this.createKey();
    const bot =
      (await this.botRepository.create({
        name,
        scopes,
        ownerId,
        keyHash: hashToken(apiKey),
      })) ??
      this.exceptionService.throw(
        ExceptionStatusKeys.Conflict,
        'Another bot already has this name',
        [BotExceptionKeys.NameTaken],
      );

    return { bot: this.toBot(bot), apiKey };
  }

  // * The prefix lets secret scanners recognise a leaked key
  private createKey(): string {
    return `cj_${createToken()}`;
  }

  private throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Bot not found',
      [BotExceptionKeys.NotFound],
    );
  }

  private toBot({ id, name, scopes, lastUsedAt, createdAt }: BotDocument): Bot {
    return {
      id,
      name,
      scopes,
      lastUsedAt: lastUsedAt?.toISOString() ?? null,
      createdAt: createdAt.toISOString(),
    };
  }
}
