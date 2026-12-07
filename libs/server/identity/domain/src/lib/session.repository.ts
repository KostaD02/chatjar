import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { SessionDocument, SessionEntity } from './session.schema';

@Injectable()
export class SessionRepository {
  constructor(
    @InjectModel(SessionEntity.name)
    private readonly sessionModel: Model<SessionEntity>,
  ) {}

  async create(session: SessionEntity): Promise<void> {
    await this.sessionModel.create(session);
  }

  findActive(tokenHash: string): Promise<SessionDocument | null> {
    return this.sessionModel
      .findOne({ tokenHash, expiresAt: { $gt: new Date() } })
      .exec();
  }

  async extend(id: string, expiresAt: Date): Promise<void> {
    await this.sessionModel.updateOne({ _id: id }, { expiresAt }).exec();
  }

  delete(tokenHash: string): Promise<SessionDocument | null> {
    return this.sessionModel.findOneAndDelete({ tokenHash }).exec();
  }

  async deleteAll(userId: string, exceptId?: string): Promise<string[]> {
    const sessions = await this.sessionModel
      .find({ userId, ...(exceptId && { _id: { $ne: exceptId } }) })
      .exec();
    const ids = sessions.map(({ id }) => id as string);

    await this.sessionModel.deleteMany({ _id: { $in: ids } }).exec();

    return ids;
  }
}
