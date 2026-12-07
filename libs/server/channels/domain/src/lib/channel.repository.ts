import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { ChannelDocument, ChannelEntity } from './channel.schema';

@Injectable()
export class ChannelRepository {
  constructor(
    @InjectModel(ChannelEntity.name)
    private readonly channelModel: Model<ChannelEntity>,
  ) {}

  async createIfMissing(
    channel: Omit<ChannelEntity, 'createdAt'>,
  ): Promise<void> {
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
}
