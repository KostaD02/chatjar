import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { UserDocument, UserEntity } from './user.schema';

@Injectable()
export class UserRepository {
  constructor(
    @InjectModel(UserEntity.name)
    private readonly userModel: Model<UserEntity>,
  ) {}

  create(user: UserEntity): Promise<UserDocument | null> {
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

  async findPasswordHash(id: string): Promise<string | null> {
    const user = await this.userModel
      .findById(id)
      .select('passwordHash')
      .exec();

    return user?.passwordHash ?? null;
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
