import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model, mongo } from 'mongoose';

import { GuestDocument, GuestEntity } from './guest.schema';

const DUPLICATE_KEY_CODE = 11000;

@Injectable()
export class GuestRepository {
  constructor(
    @InjectModel(GuestEntity.name)
    private readonly guestModel: Model<GuestEntity>,
  ) {}

  async create(guest: GuestEntity): Promise<GuestDocument | null> {
    try {
      return await this.guestModel.create(guest);
    } catch (error) {
      if (
        error instanceof mongo.MongoServerError &&
        error.code === DUPLICATE_KEY_CODE
      ) {
        return null;
      }

      throw error;
    }
  }

  findActive(tokenHash: string): Promise<GuestDocument | null> {
    return this.guestModel
      .findOne({ tokenHash, expiresAt: { $gt: new Date() } })
      .exec();
  }

  async extend(id: string, expiresAt: Date): Promise<void> {
    await this.guestModel.updateOne({ _id: id }, { expiresAt }).exec();
  }

  async delete(tokenHash: string): Promise<void> {
    await this.guestModel.deleteOne({ tokenHash }).exec();
  }
}
