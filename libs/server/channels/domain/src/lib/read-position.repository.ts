import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { ReadPositions } from '@chatjar/infra';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import {
  ReadPositionDocument,
  ReadPositionEntity,
} from './read-position.schema';

@Injectable()
export class ReadPositionRepository {
  constructor(
    @InjectModel(ReadPositionEntity.name)
    private readonly readPositionModel: Model<ReadPositionEntity>,
  ) {}

  // * Null for someone who never had any
  async find(userId: string): Promise<ReadPositions | null> {
    const document = await this.readPositionModel.findOne({ userId }).exec();

    return document && this.toPositions(document);
  }

  // * Returns the saved ones when another request created them first
  async create(
    userId: string,
    seqs: ReadPositions,
  ): Promise<ReadPositions | null> {
    try {
      // * Without the unique index, two requests could both save
      await this.readPositionModel.init();

      return this.toPositions(
        await this.readPositionModel.create({ userId, seqs }),
      );
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return this.find(userId);
      }

      throw error;
    }
  }

  // * False when the channel was already read this far
  async advance(
    userId: string,
    channelId: string,
    seq: number,
  ): Promise<boolean> {
    const { modifiedCount } = await this.readPositionModel
      .updateOne({ userId }, { $max: { [this.toPath(channelId)]: seq } })
      .exec();

    return modifiedCount > 0;
  }

  // * Only moves on when everything before the seq was read
  async advanceFrom(
    userId: string,
    channelId: string,
    seq: number,
  ): Promise<void> {
    const path = this.toPath(channelId);
    const previous = seq - 1;

    await this.readPositionModel
      .updateOne(
        {
          userId,
          // * A channel never read counts as read up to 0
          [path]: previous ? previous : { $in: [0, null] },
        },
        { $set: { [path]: seq } },
      )
      .exec();
  }

  async forgetChannel(channelId: string): Promise<void> {
    const path = this.toPath(channelId);

    await this.readPositionModel
      .updateMany({ [path]: { $exists: true } }, { $unset: { [path]: 1 } })
      .exec();
  }

  private toPath(channelId: string): string {
    return `seqs.${channelId}`;
  }

  private toPositions({ seqs }: ReadPositionDocument): ReadPositions {
    return Object.fromEntries(seqs);
  }
}
