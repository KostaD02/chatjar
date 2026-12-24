import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  Channel,
  ChannelExceptionKeys,
  DmChannel,
  DmDraft,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import {
  ChannelDocument,
  ChannelRepository,
} from '@chatjar/server/channels/domain';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { toAudience, toDm, toRoom } from './channel.mapper';

const NEW_DMS_PER_MINUTE = 10;

@Injectable()
export class DmService {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly actorService: ActorService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
    private readonly webhookOutbox: WebhookOutbox,
  ) {}

  async open(actor: ActorRef, { username }: DmDraft): Promise<DmChannel> {
    if (actor.kind !== 'user') {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Only registered users can start private messages',
        [ChannelExceptionKeys.NeedsAccount],
      );
    }

    const peer = await this.findPeer(actor, username);
    // * Names of rooms never contain colons, so the slugs can't collide
    const slug = `dm:${[actor.id, peer.id].sort().join(':')}`;
    const existing = await this.channelRepository.findBySlug(slug);

    if (existing) {
      const channel = toDm(existing, [actor, peer], actor.id);

      if (!this.isListed(existing, actor.id)) {
        await this.channelRepository.markOpened(existing.id, actor.id);
        await this.showTo(actor.id, channel);
      }

      return channel;
    }

    await this.assertWithinLimit(actor);

    const created = await this.channelRepository.create({
      type: 'dm',
      slug,
      name: slug,
      isMain: false,
      isRestricted: true,
      memberIds: [actor.id, peer.id],
      blockedBy: [],
      openedBy: [actor.id],
      lastSeq: 0,
    });

    if (!created) {
      // * Both people can open it at the same moment
      return this.open(actor, { username });
    }

    const channel = toDm(created, [actor, peer]);

    await this.showTo(actor.id, channel);

    return channel;
  }

  // * Gone from the own list on every device, until its next message
  async hide({ id }: ActorRef, channelId: string): Promise<void> {
    if (!(await this.channelRepository.hide(channelId, id))) {
      this.throwNotFound();
    }

    await this.realtimeBus.emit(
      { type: 'channel.deleted', channelId, data: {} },
      { actorIds: [id], includesAdmins: false },
    );
  }

  // * A new message brings it back for whoever hid it
  async unhide(document: ChannelDocument): Promise<void> {
    const users = await this.actorService.findAccounts(document.memberIds);

    await this.channelRepository.unhide(document.id);

    for (const id of document.hiddenBy) {
      await this.showTo(id, toDm(document, users, id));
    }
  }

  async setBlocked(
    { id }: ActorRef,
    channelId: string,
    isBlocked: boolean,
  ): Promise<void> {
    const document =
      (await this.channelRepository.setBlocked(channelId, id, isBlocked)) ??
      this.throwNotFound();
    const users = await this.actorService.findAccounts(document.memberIds);

    // * The other person only finds out when they write
    await this.realtimeBus.emit(
      {
        type: 'channel.updated',
        channelId,
        data: { channel: toDm(document, users, id) },
      },
      { actorIds: [id], includesAdmins: false },
    );
  }

  // * The other person sees it from the first message on
  async announce(document: ChannelDocument): Promise<void> {
    const users = await this.actorService.findAccounts(document.memberIds);
    const audience = toAudience(document);
    const event = {
      channelId: document.id,
      data: { channel: toDm(document, users) },
    };

    await this.realtimeBus.emit(
      { type: 'channel.created', ...event },
      audience,
    );
    await this.webhookOutbox.add({ type: 'dm.opened', ...event }, audience);
  }

  async toChannels(
    documents: ChannelDocument[],
    viewerId: string,
  ): Promise<Channel[]> {
    const shown = documents.filter(
      (document) =>
        document.type === 'room' || this.isListed(document, viewerId),
    );
    const userIds = shown
      .filter(({ type }) => type === 'dm')
      .flatMap(({ memberIds }) => memberIds);
    const users = userIds.length
      ? await this.actorService.findAccounts([...new Set(userIds)])
      : [];

    return shown.map((document) =>
      document.type === 'dm'
        ? toDm(document, users, viewerId)
        : toRoom(document),
    );
  }

  private isListed(
    { lastSeq, openedBy, hiddenBy }: ChannelDocument,
    viewerId: string,
  ): boolean {
    return (
      (!!lastSeq || openedBy.includes(viewerId)) && !hiddenBy.includes(viewerId)
    );
  }

  private showTo(actorId: string, channel: DmChannel): Promise<void> {
    return this.realtimeBus.emit(
      { type: 'channel.created', channelId: channel.id, data: { channel } },
      { actorIds: [actorId], includesAdmins: false },
    );
  }

  private throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Private messages not found',
      [ChannelExceptionKeys.NotFound],
    );
  }

  private async findPeer(actor: ActorRef, username: string): Promise<ActorRef> {
    const peer =
      (await this.actorService.findAccount(username)) ??
      this.exceptionService.throw(
        ExceptionStatusKeys.NotFound,
        'Nobody has this username',
        [ChannelExceptionKeys.UserNotFound],
      );

    return peer.id === actor.id
      ? this.exceptionService.throw(
          ExceptionStatusKeys.BadRequest,
          'You cannot message yourself',
          [ChannelExceptionKeys.OwnDm],
        )
      : peer;
  }

  private async assertWithinLimit({ id }: ActorRef): Promise<void> {
    const isAllowed = await this.rateLimitService.consume(
      `dms:${id}`,
      NEW_DMS_PER_MINUTE,
      60,
    );

    if (!isAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'You are starting private messages too fast',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }
  }
}
