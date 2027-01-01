import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { BotDocument, BotEntity } from './bot.schema';

export type NewBot = Omit<BotEntity, 'lastUsedAt' | 'createdAt'>;

@Injectable()
export class BotRepository {
  constructor(
    @InjectModel(BotEntity.name)
    private readonly botModel: Model<BotEntity>,
  ) {}

  async create(bot: NewBot): Promise<BotDocument | null> {
    await this.botModel.init();

    try {
      return await this.botModel.create(bot);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  }

  findById(id: string): Promise<BotDocument | null> {
    return this.botModel.findById(id).exec();
  }

  findByName(name: string): Promise<BotDocument | null> {
    return this.botModel.findOne({ name }).exec();
  }

  findByKey(keyHash: string): Promise<BotDocument | null> {
    return this.botModel.findOne({ keyHash }).exec();
  }

  findByIds(ids: string[]): Promise<BotDocument[]> {
    return this.botModel
      .find({ _id: { $in: ids } })
      .sort({ name: 1 })
      .exec();
  }

  findByOwner(ownerId: string): Promise<BotDocument[]> {
    return this.botModel.find({ ownerId }).sort({ _id: 1 }).exec();
  }

  search(search: string, limit: number): Promise<BotDocument[]> {
    return this.botModel
      .find({ name: { $regex: search } })
      .sort({ name: 1 })
      .limit(limit)
      .exec();
  }

  async markUsed(id: string): Promise<void> {
    await this.botModel
      .updateOne({ _id: id }, { lastUsedAt: new Date() })
      .exec();
  }

  updateScopes(
    id: string,
    ownerId: string,
    scopes: BotEntity['scopes'],
  ): Promise<BotDocument | null> {
    return this.botModel
      .findOneAndUpdate(
        { _id: id, ownerId },
        { scopes },
        { returnDocument: 'after' },
      )
      .exec();
  }

  async replaceKey(
    id: string,
    ownerId: string,
    keyHash: string,
  ): Promise<boolean> {
    const { matchedCount } = await this.botModel
      .updateOne({ _id: id, ownerId }, { keyHash })
      .exec();

    return matchedCount > 0;
  }

  async delete(id: string, ownerId: string): Promise<boolean> {
    const { deletedCount } = await this.botModel
      .deleteOne({ _id: id, ownerId })
      .exec();

    return deletedCount > 0;
  }
}
