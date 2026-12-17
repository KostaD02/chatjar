import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { ChannelDocument, ChannelEntity } from './channel.schema';

export type NewChannel = Omit<ChannelEntity, 'createdAt'>;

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

  rename(
    id: string,
    name: string,
    slug: string,
  ): Promise<ChannelDocument | null> {
    return this.ignoreDuplicate(
      this.channelModel
        .findByIdAndUpdate(id, { name, slug }, { returnDocument: 'after' })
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

  findAll(): Promise<ChannelDocument[]> {
    return this.channelModel.find().sort({ _id: 1 }).exec();
  }

  findById(id: string): Promise<ChannelDocument | null> {
    return this.channelModel.findById(id).exec();
  }

  async delete(id: string): Promise<void> {
    await this.channelModel.deleteOne({ _id: id }).exec();
  }

  async exists(id: string): Promise<boolean> {
    return !!(await this.channelModel.exists({ _id: id }).exec());
  }

  async takeNextSeq(id: string): Promise<number | null> {
    const channel = await this.channelModel
      .findByIdAndUpdate(
        id,
        { $inc: { lastSeq: 1 } },
        { returnDocument: 'after', timestamps: false },
      )
      .exec();

    return channel?.lastSeq ?? null;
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
