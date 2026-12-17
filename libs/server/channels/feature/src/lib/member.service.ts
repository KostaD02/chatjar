import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ChannelExceptionKeys,
  ExceptionStatusKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  ChannelDocument,
  ChannelRepository,
} from '@chatjar/server/channels/domain';
import { ActorService } from '@chatjar/server/identity/feature';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

import { toRoom } from './channel.mapper';

@Injectable()
export class MemberService {
  constructor(
    private readonly channelRepository: ChannelRepository,
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async list(channelId: string): Promise<ActorRef[]> {
    const { memberIds } = this.assertFound(
      await this.channelRepository.findRoom(channelId),
    );

    return this.actorService.findAccounts(memberIds);
  }

  async add(channelId: string, userId: string): Promise<void> {
    const account = await this.actorService.find(userId);

    if (!account || account.actor.kind === 'guest') {
      return this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Only registered users and bots can be members',
        [ChannelExceptionKeys.InvalidMember],
      );
    }

    const document = this.assertFound(
      await this.channelRepository.addMember(channelId, userId),
    );
    const channel = toRoom(document);

    // * For the new member, the channel starts to exist now
    await this.realtimeBus.emit(
      { type: 'channel.created', channelId, data: { channel } },
      { actorIds: [userId], includesAdmins: false },
    );
  }

  async remove(channelId: string, userId: string): Promise<void> {
    this.assertFound(
      await this.channelRepository.removeMember(channelId, userId),
    );

    const user = await this.actorService.find(userId);

    if (user?.isAdmin) {
      return;
    }

    await this.realtimeBus.emit(
      { type: 'channel.deleted', channelId, data: {} },
      { actorIds: [userId], includesAdmins: false },
    );
  }

  private assertFound(channel: ChannelDocument | null): ChannelDocument {
    return (
      channel ??
      this.exceptionService.throw(
        ExceptionStatusKeys.NotFound,
        'Restricted channel not found',
        [ChannelExceptionKeys.NotFound],
      )
    );
  }
}
