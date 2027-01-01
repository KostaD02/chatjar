import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  Message,
  MessageExceptionKeys,
  MessagePage,
  MessageUpdate,
  SendMessageFrame,
} from '@chatjar/infra';

import {
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { ChannelService } from '@chatjar/server/channels/feature';
import { ActorSession } from '@chatjar/server/identity/feature';
import {
  MessageDocument,
  MessageRepository,
} from '@chatjar/server/messages/domain';
import { RestrictionRepository } from '@chatjar/server/moderation/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { MESSAGE_CONFIG } from './message.constants';

type Viewer = Omit<ActorSession, 'id'>;

export type MessageRequest = Omit<SendMessageFrame, 'type'>;

@Injectable()
export class MessageService {
  constructor(
    private readonly messageRepository: MessageRepository,
    private readonly restrictionRepository: RestrictionRepository,
    private readonly channelService: ChannelService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly env: EnvironmentService,
    private readonly realtimeBus: RealtimeBus,
    private readonly webhookOutbox: WebhookOutbox,
  ) {}

  async list(
    viewer: Viewer,
    channelId: string,
    before?: number,
  ): Promise<MessagePage> {
    await this.channelService.assertVisible(channelId, viewer);

    const documents = await this.messageRepository.findLatest(
      channelId,
      MESSAGE_CONFIG.PAGE_SIZE + 1,
      before,
    );
    const messages = documents
      .slice(0, MESSAGE_CONFIG.PAGE_SIZE)
      .reverse()
      .map((document) => this.toMessage(document));

    return { messages, hasMore: documents.length > messages.length };
  }

  async find(viewer: Viewer, id: string): Promise<Message> {
    const document = await this.messageRepository.findById(id);

    if (!document) {
      return this.throwDeleted();
    }

    await this.channelService.assertVisible(document.channelId, viewer);

    return this.toMessage(document);
  }

  async create(
    viewer: Viewer,
    { channelId, nonce, message }: MessageRequest,
  ): Promise<Message> {
    const author = viewer.actor;

    await this.assertNotTooFast(author);

    const existing = await this.messageRepository.findByNonce(author.id, nonce);

    if (existing) {
      return this.toSentMessage(existing);
    }

    await this.assertNotRestricted(viewer);
    await this.assertGuestsWithinLimit(author, channelId);

    const { seq, audience } = await this.channelService.takeNextSeq(
      channelId,
      viewer,
    );
    const document = await this.messageRepository.create({
      channelId,
      seq,
      kind: message.kind,
      author,
      content: message.content,
      nonce,
    });

    if (!document) {
      return this.findSent(author, nonce);
    }

    const created = this.toMessage(document);
    const event = {
      type: 'message.created' as const,
      channelId,
      data: { message: created },
    };

    await this.realtimeBus.emit(event, audience);
    await this.webhookOutbox.add(event, audience);

    return created;
  }

  async edit(
    viewer: Viewer,
    channelId: string,
    id: string,
    { content }: MessageUpdate,
  ): Promise<Message> {
    await this.assertNotTooFast(viewer.actor);

    const current = await this.findOwn(viewer, channelId, id);

    if (current.kind !== 'text') {
      return this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Only text can be edited',
        [MessageExceptionKeys.UnsupportedKind],
      );
    }

    if (current.content.text === content.text) {
      return this.toMessage(current);
    }

    await this.assertNotRestricted(viewer);
    await this.assertGuestsWithinLimit(viewer.actor, channelId);

    const audience = await this.channelService.findWritable(channelId, viewer);
    const document =
      (await this.messageRepository.edit(id, content)) ?? this.throwDeleted();
    const message = this.toMessage(document);

    await this.realtimeBus.emit(
      { type: 'message.updated', channelId, data: { message } },
      audience,
    );

    return message;
  }

  async deleteOwn(
    viewer: Viewer,
    channelId: string,
    id: string,
  ): Promise<void> {
    await this.findOwn(viewer, channelId, id);
    await this.delete(id);
  }

  async delete(id: string): Promise<void> {
    const document = await this.messageRepository.delete(id);

    if (!document) {
      return this.throwDeleted();
    }

    const { channelId } = document;

    await this.realtimeBus.emit(
      { type: 'message.deleted', channelId, data: { messageId: id } },
      await this.channelService.findAudience(channelId),
    );
  }

  private async findOwn(
    viewer: Viewer,
    channelId: string,
    id: string,
  ): Promise<MessageDocument> {
    await this.channelService.assertVisible(channelId, viewer);

    const document = await this.messageRepository.findById(id);

    if (!document || document.channelId !== channelId) {
      return this.throwDeleted();
    }

    if (document.author.id !== viewer.actor.id) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Someone else wrote this message',
        [ExceptionStatusKeys.Forbidden],
      );
    }

    return document;
  }

  private async assertNotRestricted({ actor, bot }: Viewer): Promise<void> {
    if (await this.restrictionRepository.findActive(actor.id, bot?.ownerId)) {
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'You are muted',
        [MessageExceptionKeys.Muted],
      );
    }
  }

  private async assertNotTooFast({ id }: ActorRef): Promise<void> {
    const isAllowed = await this.rateLimitService.consume(
      `messages:${id}`,
      MESSAGE_CONFIG.BURST_LIMIT,
      MESSAGE_CONFIG.BURST_WINDOW_SECONDS,
    );

    if (!isAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'You are sending messages too fast',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }
  }

  private async assertGuestsWithinLimit(
    { kind }: ActorRef,
    channelId: string,
  ): Promise<void> {
    if (kind !== 'guest') {
      return;
    }

    const areGuestsAllowed = await this.rateLimitService.consume(
      `guest-messages:${channelId}`,
      this.env.get('GUEST_MESSAGES_PER_MINUTE'),
      60,
    );

    if (!areGuestsAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'Guests are sending too many messages',
        [MessageExceptionKeys.TooManyFromGuests],
      );
    }
  }

  private async findSent(author: ActorRef, nonce: string): Promise<Message> {
    const document = await this.messageRepository.findByNonce(author.id, nonce);

    return document
      ? this.toSentMessage(document)
      : this.exceptionService.throw(
          ExceptionStatusKeys.InternalServerError,
          'Message could not be saved',
          [ExceptionStatusKeys.InternalServerError],
        );
  }

  private toSentMessage(document: MessageDocument): Message {
    return document.deletedAt ? this.throwDeleted() : this.toMessage(document);
  }

  private throwDeleted(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'This message was deleted',
      [MessageExceptionKeys.Deleted],
    );
  }

  private toMessage(document: MessageDocument): Message {
    const { id, channelId, seq, author, content, nonce, createdAt, editedAt } =
      document;

    return {
      id,
      channelId,
      seq,
      kind: document.kind as Message['kind'],
      author: { kind: author.kind, id: author.id, name: author.name },
      content,
      nonce,
      createdAt: createdAt.toISOString(),
      editedAt: editedAt?.toISOString() ?? null,
    };
  }
}
