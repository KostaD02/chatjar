import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { Message, ReportEntry } from '@chatjar/infra';

import { isDuplicateKeyError } from '@chatjar/server/infra/data-access';

import { ReportDocument, ReportEntity } from './report.schema';

const MAX_ENTRIES = 20;

@Injectable()
export class ReportRepository {
  constructor(
    @InjectModel(ReportEntity.name)
    private readonly reportModel: Model<ReportEntity>,
  ) {}

  // * A message has one report, where each person counts once
  async add(message: Message, entry: ReportEntry): Promise<void> {
    const filter = {
      messageId: message.id,
      'entries.reporter.id': { $ne: entry.reporter.id },
    };
    const update = {
      $setOnInsert: { message },
      $push: { entries: { $each: [entry], $slice: MAX_ENTRIES } },
    };

    try {
      await this.reportModel.updateOne(filter, update, { upsert: true }).exec();
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      // * Either this person is already on it, or two people were first at once
      await this.reportModel.updateOne(filter, update).exec();
    }
  }

  findPage(limit: number, beforeId?: string): Promise<ReportDocument[]> {
    return this.reportModel
      .find(beforeId ? { _id: { $lt: beforeId } } : {})
      .sort({ _id: -1 })
      .limit(limit)
      .exec();
  }

  count(): Promise<number> {
    return this.reportModel.countDocuments().exec();
  }

  async delete(id: string): Promise<void> {
    await this.reportModel.deleteOne({ _id: id }).exec();
  }
}
