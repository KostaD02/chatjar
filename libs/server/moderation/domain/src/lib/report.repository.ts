import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { ReportEntry } from '@chatjar/infra';

import {
  encryptPlainValues,
  isDuplicateKeyError,
} from '@chatjar/server/infra/data-access';

import { ReportDocument, ReportEntity } from './report.schema';

const MAX_ENTRIES = 20;

type ReportedMessage = Pick<ReportEntity, 'message' | 'encryptedContent'>;

@Injectable()
export class ReportRepository {
  constructor(
    @InjectModel(ReportEntity.name)
    private readonly reportModel: Model<ReportEntity>,
  ) {}

  encryptPlain(encrypt: (content: unknown) => string): Promise<void> {
    return encryptPlainValues(
      this.reportModel,
      'message.content',
      'encryptedContent',
      encrypt,
    );
  }

  async add(
    reported: ReportedMessage,
    entry: ReportEntry,
  ): Promise<string | null> {
    const filter = {
      messageId: reported.message.id,
      'entries.reporter.id': { $ne: entry.reporter.id },
    };
    const update = {
      $setOnInsert: reported,
      $push: { entries: { $each: [entry], $slice: MAX_ENTRIES } },
    };

    try {
      const { upsertedId } = await this.reportModel
        .updateOne(filter, update, { upsert: true })
        .exec();

      return upsertedId?.toString() ?? null;
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      await this.reportModel.updateOne(filter, update).exec();

      return null;
    }
  }

  findPage(limit: number, beforeId?: string): Promise<ReportDocument[]> {
    return this.reportModel
      .find(beforeId ? { _id: { $lt: beforeId } } : {})
      .sort({ _id: -1 })
      .limit(limit)
      .exec();
  }

  findById(id: string): Promise<ReportDocument | null> {
    return this.reportModel.findById(id).exec();
  }

  count(): Promise<number> {
    return this.reportModel.countDocuments().exec();
  }

  async delete(id: string): Promise<void> {
    await this.reportModel.deleteOne({ _id: id }).exec();
  }
}
