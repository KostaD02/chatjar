import { Injectable, OnModuleInit } from '@nestjs/common';

import {
  Channel,
  ChannelExceptionKeys,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelDocument,
  ChannelRepository,
} from '@chatjar/server/channels/domain';

@Injectable()
export class ChannelService implements OnModuleInit {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly exceptionService: ExceptionService,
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

  private throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Channel not found',
      [ChannelExceptionKeys.NotFound],
    );
  }

  private toChannel(channel: ChannelDocument): Channel {
    const { id, type, slug, name, isMain, createdAt } = channel;

    return {
      id,
      type,
      slug,
      name,
      isMain,
      createdAt: createdAt.toISOString(),
    };
  }
}
