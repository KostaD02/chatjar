import { Injectable } from '@nestjs/common';

import {
  ChannelExceptionKeys,
  ExceptionStatusKeys,
  ReadPositions,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelRepository,
  ReadPositionRepository,
} from '@chatjar/server/channels/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

type Viewer = Pick<ActorSession, 'actor' | 'isAdmin'>;

@Injectable()
export class ReadPositionService {
  constructor(
    private readonly readPositionRepository: ReadPositionRepository,
    private readonly channelRepository: ChannelRepository,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  // * At first everything but DMs counts as read
  async list({ actor, isAdmin }: Viewer): Promise<ReadPositions> {
    const saved = await this.readPositionRepository.find(actor.id);

    if (saved) {
      return saved;
    }

    const channels = await this.channelRepository.findVisible({
      actorId: actor.id,
      isAdmin,
    });
    const rooms = channels.filter(({ type }) => type === 'room');

    return (
      (await this.readPositionRepository.create(
        actor.id,
        Object.fromEntries(rooms.map(({ id, lastSeq }) => [id, lastSeq])),
      )) ?? {}
    );
  }

  async markRead(
    { actor, isAdmin }: Viewer,
    channelId: string,
    seq: number,
  ): Promise<void> {
    const channel =
      (await this.channelRepository.findVisibleById(channelId, {
        actorId: actor.id,
        isAdmin,
      })) ??
      this.exceptionService.throw(
        ExceptionStatusKeys.NotFound,
        'Channel not found',
        [ChannelExceptionKeys.NotFound],
      );
    const read = Math.min(seq, channel.lastSeq);
    const isAdvanced = await this.readPositionRepository.advance(
      actor.id,
      channelId,
      read,
    );

    if (isAdvanced) {
      await this.realtimeBus.emit(
        { type: 'channel.read', channelId, data: { seq: read } },
        { actorIds: [actor.id], includesAdmins: false },
      );
    }
  }
}
