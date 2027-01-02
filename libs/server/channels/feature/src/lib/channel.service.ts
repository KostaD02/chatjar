import { Injectable, OnModuleInit } from '@nestjs/common';

import {
  Channel,
  ChannelDraft,
  ChannelExceptionKeys,
  ChannelUpdate,
  ExceptionStatusKeys,
  RoomChannel,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelDocument,
  ChannelRepository,
  ChannelViewer,
  ReadPositionRepository,
} from '@chatjar/server/channels/domain';
import { FileRepository } from '@chatjar/server/files/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageRepository } from '@chatjar/server/messages/domain';
import {
  Audience,
  ChatEventDraft,
  RealtimeBus,
} from '@chatjar/server/realtime/data-access';

import { toAudience, toRoom } from './channel.mapper';
import { DmService } from './dm.service';
import { toSlug } from './slug';

type Viewer = Pick<ActorSession, 'actor' | 'isAdmin'>;

@Injectable()
export class ChannelService implements OnModuleInit {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly messageRepository: MessageRepository,
    private readonly fileRepository: FileRepository,
    private readonly readPositionRepository: ReadPositionRepository,
    private readonly dmService: DmService,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.channelRepository.createIfMissing({
      type: 'room',
      slug: 'main',
      name: 'Main',
      isMain: true,
      isRestricted: false,
      memberIds: [],
      blockedBy: [],
      openedBy: [],
      lastSeq: 0,
    });
  }

  async list(viewer: Viewer): Promise<Channel[]> {
    const channels = await this.channelRepository.findVisible(
      this.toChannelViewer(viewer),
    );

    return this.dmService.toChannels(channels, viewer.actor.id);
  }

  async create({ name, isRestricted }: ChannelDraft): Promise<RoomChannel> {
    const created = await this.channelRepository.create({
      type: 'room',
      slug: toSlug(name),
      name,
      isMain: false,
      isRestricted,
      memberIds: [],
      blockedBy: [],
      openedBy: [],
      lastSeq: 0,
    });
    const document = created ?? this.throwNameTaken();
    const channel = toRoom(document);

    await this.realtimeBus.emit(
      { type: 'channel.created', channelId: channel.id, data: { channel } },
      toAudience(document),
    );

    return channel;
  }

  async update(
    id: string,
    { name, isRestricted }: ChannelUpdate,
  ): Promise<RoomChannel> {
    const current = await this.findRoom(id);

    if (current.isMain && isRestricted) {
      this.throwMainChannel('The main channel is always open');
    }

    const updated = await this.channelRepository.update(id, {
      name,
      slug: current.isMain ? current.slug : toSlug(name),
      ...(isRestricted !== undefined && { isRestricted }),
    });
    const document = updated ?? this.throwNameTaken();
    const channel = toRoom(document);
    const event = {
      type: 'channel.updated',
      channelId: id,
      data: { channel },
    } as const;

    if (document.isRestricted === current.isRestricted) {
      await this.realtimeBus.emit(event, toAudience(document));
    } else {
      await this.announceAccess(document, event);
    }

    return channel;
  }

  async delete(id: string): Promise<void> {
    const channel = await this.findRoom(id);

    if (channel.isMain) {
      this.throwMainChannel('The main channel cannot be deleted');
    }

    // * The channel goes first, so nobody can write to it while its messages go
    await this.channelRepository.delete(id);
    await this.messageRepository.deleteByChannel(id);
    await this.fileRepository.deleteByChannel(id);
    await this.readPositionRepository.forgetChannel(id);
    await this.realtimeBus.emit(
      { type: 'channel.deleted', channelId: id, data: {} },
      toAudience(channel),
    );
  }

  async assertVisible(id: string, viewer: Viewer): Promise<void> {
    const isVisible = await this.channelRepository.isVisible(
      id,
      this.toChannelViewer(viewer),
    );

    if (!isVisible) {
      this.throwNotFound();
    }
  }

  async takeNextSeq(
    id: string,
    viewer: Viewer,
  ): Promise<{ seq: number; audience: Audience | null }> {
    const channel = await this.channelRepository.takeNextSeq(
      id,
      this.toChannelViewer(viewer),
    );

    if (!channel) {
      await this.assertVisible(id, viewer);

      return this.throwBlocked();
    }

    if (channel.type === 'dm' && channel.lastSeq === 1) {
      await this.dmService.announce(channel);
    }

    if (channel.hiddenBy.length) {
      await this.dmService.unhide(channel);
    }

    await this.readPositionRepository.advanceFrom(
      viewer.actor.id,
      id,
      channel.lastSeq,
    );

    return { seq: channel.lastSeq, audience: toAudience(channel) };
  }

  async findWritable(id: string, viewer: Viewer): Promise<Audience | null> {
    const channel =
      (await this.channelRepository.findVisibleById(
        id,
        this.toChannelViewer(viewer),
      )) ?? this.throwNotFound();

    return channel.blockedBy.length ? this.throwBlocked() : toAudience(channel);
  }

  async findAudience(id: string): Promise<Audience | null> {
    return toAudience(
      (await this.channelRepository.findById(id)) ?? this.throwNotFound(),
    );
  }

  private toChannelViewer({ actor, isAdmin }: Viewer): ChannelViewer {
    return { actorId: actor.id, isAdmin };
  }

  private async findRoom(id: string): Promise<ChannelDocument> {
    return (await this.channelRepository.findRoom(id)) ?? this.throwNotFound();
  }

  private async announceAccess(
    document: ChannelDocument,
    updated: ChatEventDraft,
  ): Promise<void> {
    const insiders: Audience = {
      actorIds: document.memberIds,
      includesAdmins: true,
    };
    const { channelId } = updated;

    await this.realtimeBus.emit(updated, insiders);
    await this.realtimeBus.emitToOthers(
      document.isRestricted
        ? { type: 'channel.deleted', channelId, data: {} }
        : {
            type: 'channel.created',
            channelId,
            data: { channel: toRoom(document) },
          },
      insiders,
    );
  }

  private throwBlocked(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.Forbidden,
      'One of the two people blocked the other',
      [ChannelExceptionKeys.Blocked],
    );
  }

  private throwMainChannel(message: string): never {
    return this.exceptionService.throw(ExceptionStatusKeys.Forbidden, message, [
      ChannelExceptionKeys.MainChannel,
    ]);
  }

  private throwNameTaken(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.Conflict,
      'Another channel already has this name',
      [ChannelExceptionKeys.NameTaken],
    );
  }

  private throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Channel not found',
      [ChannelExceptionKeys.NotFound],
    );
  }
}
