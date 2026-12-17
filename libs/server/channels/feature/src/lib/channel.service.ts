import { Injectable, OnModuleInit } from '@nestjs/common';

import {
  Channel,
  ChannelDraft,
  ChannelExceptionKeys,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelDocument,
  ChannelRepository,
} from '@chatjar/server/channels/domain';
import { MessageRepository } from '@chatjar/server/messages/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { toSlug } from './slug';

@Injectable()
export class ChannelService implements OnModuleInit {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly messageRepository: MessageRepository,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.channelRepository.createIfMissing({
      type: 'room',
      slug: 'main',
      name: 'Main',
      isMain: true,
      lastSeq: 0,
    });
  }

  async list(): Promise<Channel[]> {
    const channels = await this.channelRepository.findAll();

    return channels.map((channel) => this.toChannel(channel));
  }

  async create({ name }: ChannelDraft): Promise<Channel> {
    const document = await this.channelRepository.create({
      type: 'room',
      slug: toSlug(name),
      name,
      isMain: false,
      lastSeq: 0,
    });
    const channel = this.toChannel(document ?? this.throwNameTaken());

    await this.realtimeBus.emit({
      type: 'channel.created',
      channelId: channel.id,
      data: { channel },
    });

    return channel;
  }

  async rename(id: string, { name }: ChannelDraft): Promise<Channel> {
    const { isMain, slug } = await this.find(id);
    const document = await this.channelRepository.rename(
      id,
      name,
      // * The main channel is found by its slug on every start
      isMain ? slug : toSlug(name),
    );
    const channel = this.toChannel(document ?? this.throwNameTaken());

    await this.realtimeBus.emit({
      type: 'channel.updated',
      channelId: id,
      data: { channel },
    });

    return channel;
  }

  async delete(id: string): Promise<void> {
    const { isMain } = await this.find(id);

    if (isMain) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'The main channel cannot be deleted',
        [ChannelExceptionKeys.MainChannel],
      );
    }

    // * The channel goes first, so nobody can write to it while its messages go
    await this.channelRepository.delete(id);
    await this.messageRepository.deleteByChannel(id);
    await this.realtimeBus.emit({
      type: 'channel.deleted',
      channelId: id,
      data: {},
    });
  }

  async assertExists(id: string): Promise<void> {
    if (!(await this.channelRepository.exists(id))) {
      this.throwNotFound();
    }
  }

  async takeNextSeq(id: string): Promise<number> {
    return (
      (await this.channelRepository.takeNextSeq(id)) ?? this.throwNotFound()
    );
  }

  private async find(id: string): Promise<ChannelDocument> {
    return (await this.channelRepository.findById(id)) ?? this.throwNotFound();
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

  private toChannel(channel: ChannelDocument): Channel {
    const { id, type, slug, name, isMain, lastSeq, createdAt } = channel;

    return {
      id,
      type,
      slug,
      name,
      isMain,
      lastSeq,
      createdAt: createdAt.toISOString(),
    };
  }
}
