import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { RestrictionDocument, RestrictionEntity } from './restriction.schema';

export type NewRestriction = Omit<RestrictionEntity, 'actorId'>;

@Injectable()
export class RestrictionRepository {
  constructor(
    @InjectModel(RestrictionEntity.name)
    private readonly restrictionModel: Model<RestrictionEntity>,
  ) {}

  // * A bot is also held back by what its owner did, and a ban beats a mute
  findActive(
    actorId: string,
    ownerId = actorId,
  ): Promise<RestrictionDocument | null> {
    return this.restrictionModel
      .findOne({ actorId: { $in: [actorId, ownerId] }, ...this.whereActive() })
      .sort({ type: 1 })
      .exec();
  }

  findPage(limit: number, beforeId?: string): Promise<RestrictionDocument[]> {
    return this.restrictionModel
      .find({
        ...this.whereActive(),
        ...(beforeId && { _id: { $lt: beforeId } }),
      })
      .sort({ _id: -1 })
      .limit(limit)
      .exec();
  }

  // * An actor has one restriction at a time, so a new one replaces it
  async save(actorId: string, restriction: NewRestriction): Promise<void> {
    await this.restrictionModel
      .updateOne({ actorId }, restriction, { upsert: true })
      .exec();
  }

  async delete(actorId: string): Promise<void> {
    await this.restrictionModel.deleteOne({ actorId }).exec();
  }

  // * MongoDB removes expired documents only about once a minute
  private whereActive() {
    return { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] };
  }
}
