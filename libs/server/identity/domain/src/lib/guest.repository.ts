import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { GuestDocument, GuestEntity } from './guest.schema';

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
      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  }

  findById(id: string): Promise<GuestDocument | null> {
    return this.guestModel.findById(id).exec();
  }

  findActive(tokenHash: string): Promise<GuestDocument | null> {
    return this.guestModel
      .findOne({ tokenHash, expiresAt: { $gt: new Date() } })
      .exec();
  }

  async extend(id: string, expiresAt: Date): Promise<void> {
    await this.guestModel.updateOne({ _id: id }, { expiresAt }).exec();
  }

  delete(tokenHash: string): Promise<GuestDocument | null> {
    return this.guestModel.findOneAndDelete({ tokenHash }).exec();
  }
}
