import { Injectable, OnModuleInit } from '@nestjs/common';

import {
  Channel,
  ChannelDraft,
  ChannelExceptionKeys,
  ChannelRename,
  ExceptionStatusKeys,
  RoomChannel,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelDocument,
  ChannelRepository,
  ChannelViewer,
} from '@chatjar/server/channels/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageRepository } from '@chatjar/server/messages/domain';
import { Audience, RealtimeBus } from '@chatjar/server/realtime/data-access';

import { toAudience, toRoom } from './channel.mapper';
import { DmService } from './dm.service';
import { toSlug } from './slug';

type Viewer = Pick<ActorSession, 'actor' | 'isAdmin'>;

@Injectable()
export class ChannelService implements OnModuleInit {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly messageRepository: MessageRepository,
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

  async rename(id: string, { name }: ChannelRename): Promise<RoomChannel> {
    const { isMain, slug } = await this.findRoom(id);
    const renamed = await this.channelRepository.rename(
      id,
      name,
      // * The main channel is found by its slug on every start
      isMain ? slug : toSlug(name),
    );
    const document = renamed ?? this.throwNameTaken();
    const channel = toRoom(document);

    await this.realtimeBus.emit(
      { type: 'channel.updated', channelId: id, data: { channel } },
      toAudience(document),
    );

    return channel;
  }

  async delete(id: string): Promise<void> {
    const channel = await this.findRoom(id);

    if (channel.isMain) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'The main channel cannot be deleted',
        [ChannelExceptionKeys.MainChannel],
      );
    }

    // * The channel goes first, so nobody can write to it while its messages go
    await this.channelRepository.delete(id);
    await this.messageRepository.deleteByChannel(id);
    await this.realtimeBus.emit(
      { type: 'channel.deleted', channelId: id, data: {} },
      toAudience(channel),
    );
  }

  // * A channel someone can't see doesn't exist for them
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

      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'One of the two people blocked the other',
        [ChannelExceptionKeys.Blocked],
      );
    }

    if (channel.type === 'dm' && channel.lastSeq === 1) {
      await this.dmService.announce(channel);
    }

    return { seq: channel.lastSeq, audience: toAudience(channel) };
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
