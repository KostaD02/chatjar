import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { UserDocument, UserEntity } from './user.schema';

export type NewUser = Omit<
  UserEntity,
  'resetTokenHash' | 'resetExpiresAt' | 'createdAt' | 'updatedAt'
>;

const NO_RESET = { resetTokenHash: null, resetExpiresAt: null };

@Injectable()
export class UserRepository {
  constructor(
    @InjectModel(UserEntity.name)
    private readonly userModel: Model<UserEntity>,
  ) {}

  create(user: NewUser): Promise<UserDocument | null> {
    return this.nullIfTaken(async () => {
      // * Without the unique index, the same username could be saved twice
      await this.userModel.init();

      return this.userModel.create(user);
    });
  }

  update(
    id: string,
    changes: Partial<UserEntity>,
  ): Promise<UserDocument | null> {
    return this.nullIfTaken(() =>
      this.userModel
        .findByIdAndUpdate(id, changes, { returnDocument: 'after' })
        .exec(),
    );
  }

  findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  findByIds(ids: string[]): Promise<UserDocument[]> {
    return this.userModel
      .find({ _id: { $in: ids } })
      .sort({ username: 1 })
      .exec();
  }

  findByUsername(username: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ username }).exec();
  }

  findAdmin(needsSetup?: boolean): Promise<UserDocument | null> {
    return this.userModel
      .findOne({
        role: 'admin',
        ...(needsSetup !== undefined && { needsSetup }),
      })
      .exec();
  }

  // * Returns null when the setup was finished or another server renewed it first
  renewSetupPassword(
    { id, updatedAt }: UserDocument,
    passwordHash: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        { _id: id, needsSetup: true, updatedAt },
        { passwordHash },
        { returnDocument: 'after' },
      )
      .exec();
  }

  findPage(
    search: string,
    limit: number,
    beforeId?: string,
  ): Promise<UserDocument[]> {
    const username = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    return this.userModel
      .find({
        ...(username && { username: { $regex: username } }),
        ...(beforeId && { _id: { $lt: beforeId } }),
      })
      .sort({ _id: -1 })
      .limit(limit)
      .exec();
  }

  // * Admins recover through the server log, so they never get a link
  async saveReset(
    id: string,
    resetTokenHash: string,
    resetExpiresAt: Date,
  ): Promise<boolean> {
    const { matchedCount } = await this.userModel
      .updateOne({ _id: id, role: 'user' }, { resetTokenHash, resetExpiresAt })
      .exec();

    return matchedCount > 0;
  }

  async hasReset(tokenHash: string): Promise<boolean> {
    return !!(await this.userModel.exists(this.whereReset(tokenHash)).exec());
  }

  useReset(
    tokenHash: string,
    passwordHash: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOneAndUpdate(
        this.whereReset(tokenHash),
        { passwordHash, ...NO_RESET },
        { returnDocument: 'after' },
      )
      .exec();
  }

  async changePassword(id: string, passwordHash: string): Promise<void> {
    await this.userModel
      .updateOne({ _id: id }, { passwordHash, ...NO_RESET })
      .exec();
  }

  async findPasswordHash(id: string): Promise<string | null> {
    const user = await this.userModel
      .findById(id)
      .select('passwordHash')
      .exec();

    return user?.passwordHash ?? null;
  }

  private whereReset(resetTokenHash: string) {
    return { resetTokenHash, resetExpiresAt: { $gt: new Date() } };
  }

  private async nullIfTaken(
    save: () => Promise<UserDocument | null>,
  ): Promise<UserDocument | null> {
    try {
      return await save();
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  }
}
