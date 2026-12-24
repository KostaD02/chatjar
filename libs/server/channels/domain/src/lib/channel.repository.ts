import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model, UpdateQuery } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { ChannelDocument, ChannelEntity } from './channel.schema';

export type NewChannel = Omit<
  ChannelEntity,
  'createdAt' | 'lastMessageAt' | 'hiddenBy'
>;

export interface ChannelViewer {
  actorId: string;
  isAdmin: boolean;
}

@Injectable()
export class ChannelRepository {
  constructor(
    @InjectModel(ChannelEntity.name)
    private readonly channelModel: Model<ChannelEntity>,
  ) {}

  // * Both return null when another channel already uses the slug
  create(channel: NewChannel): Promise<ChannelDocument | null> {
    return this.ignoreDuplicate(this.channelModel.create(channel));
  }

  update(
    id: string,
    changes: Pick<ChannelEntity, 'name' | 'slug'> &
      Partial<Pick<ChannelEntity, 'isRestricted'>>,
  ): Promise<ChannelDocument | null> {
    return this.ignoreDuplicate(
      this.channelModel
        .findByIdAndUpdate(id, changes, { returnDocument: 'after' })
        .exec(),
    );
  }

  async createIfMissing(channel: NewChannel): Promise<void> {
    // * Without the unique index, two servers starting together could both insert
    await this.channelModel.init();
    await this.channelModel
      .updateOne(
        { slug: channel.slug },
        { $setOnInsert: channel },
        { upsert: true },
      )
      .exec();
  }

  findVisible(viewer: ChannelViewer): Promise<ChannelDocument[]> {
    return this.channelModel
      .find(this.whereVisible(viewer))
      .sort({ _id: 1 })
      .exec();
  }

  findVisibleById(
    id: string,
    viewer: ChannelViewer,
  ): Promise<ChannelDocument | null> {
    return this.channelModel
      .findOne({ _id: id, ...this.whereVisible(viewer) })
      .exec();
  }

  findById(id: string): Promise<ChannelDocument | null> {
    return this.channelModel.findById(id).exec();
  }

  findRoom(id: string): Promise<ChannelDocument | null> {
    return this.channelModel.findOne({ _id: id, type: 'room' }).exec();
  }

  findBySlug(slug: string): Promise<ChannelDocument | null> {
    return this.channelModel.findOne({ slug }).exec();
  }

  async delete(id: string): Promise<void> {
    await this.channelModel.deleteOne({ _id: id }).exec();
  }

  async isVisible(id: string, viewer: ChannelViewer): Promise<boolean> {
    return !!(await this.channelModel
      .exists({ _id: id, ...this.whereVisible(viewer) })
      .exec());
  }

  // * Also returns null when one of the two people in a DM blocked the other
  takeNextSeq(
    id: string,
    viewer: ChannelViewer,
  ): Promise<ChannelDocument | null> {
    return this.channelModel
      .findOneAndUpdate(
        {
          _id: id,
          'blockedBy.0': { $exists: false },
          ...this.whereVisible(viewer),
        },
        { $inc: { lastSeq: 1 }, $set: { lastMessageAt: new Date() } },
        { returnDocument: 'after', timestamps: false },
      )
      .exec();
  }

  addMember(id: string, userId: string): Promise<ChannelDocument | null> {
    return this.updateMembers(id, { $addToSet: { memberIds: userId } });
  }

  removeMember(id: string, userId: string): Promise<ChannelDocument | null> {
    return this.updateMembers(id, { $pull: { memberIds: userId } });
  }

  async markOpened(id: string, memberId: string): Promise<void> {
    await this.channelModel
      .updateOne(
        { _id: id },
        { $addToSet: { openedBy: memberId }, $pull: { hiddenBy: memberId } },
      )
      .exec();
  }

  // * False when it isn't a DM of this member
  async hide(id: string, memberId: string): Promise<boolean> {
    const { matchedCount } = await this.channelModel
      .updateOne(
        { _id: id, type: 'dm', memberIds: memberId },
        { $addToSet: { hiddenBy: memberId } },
      )
      .exec();

    return matchedCount > 0;
  }

  async unhide(id: string): Promise<void> {
    await this.channelModel
      .updateOne({ _id: id }, { $set: { hiddenBy: [] } })
      .exec();
  }

  setBlocked(
    id: string,
    memberId: string,
    isBlocked: boolean,
  ): Promise<ChannelDocument | null> {
    return this.channelModel
      .findOneAndUpdate(
        { _id: id, type: 'dm', memberIds: memberId },
        { [isBlocked ? '$addToSet' : '$pull']: { blockedBy: memberId } },
        { returnDocument: 'after' },
      )
      .exec();
  }

  private updateMembers(
    id: string,
    update: UpdateQuery<ChannelEntity>,
  ): Promise<ChannelDocument | null> {
    return this.channelModel
      .findOneAndUpdate({ _id: id, type: 'room', isRestricted: true }, update, {
        returnDocument: 'after',
      })
      .exec();
  }

  private whereVisible({ actorId, isAdmin }: ChannelViewer) {
    return {
      $or: [
        { memberIds: actorId },
        // ? Channels from before this field count as open
        {
          type: 'room' as const,
          ...(!isAdmin && { isRestricted: { $ne: true } }),
        },
      ],
    };
  }

  private async ignoreDuplicate<T>(write: Promise<T>): Promise<T | null> {
    try {
      return await write;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  }
}
