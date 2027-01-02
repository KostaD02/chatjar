import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import {
  encryptPlainValues,
  isDuplicateKeyError,
} from '@chatjar/server/infra/data-access';

import { MessageDocument, MessageEntity } from './message.schema';

export type NewMessage = Omit<
  MessageEntity,
  'createdAt' | 'deletedAt' | 'editedAt'
> & { _id?: string };

@Injectable()
export class MessageRepository {
  constructor(
    @InjectModel(MessageEntity.name)
    private readonly messageModel: Model<MessageEntity>,
  ) {}

  encryptPlain(encrypt: (content: unknown) => string): Promise<void> {
    return encryptPlainValues(
      this.messageModel,
      'content',
      'encryptedContent',
      encrypt,
    );
  }

  async create(message: NewMessage): Promise<MessageDocument | null> {
    try {
      return await this.messageModel.create(message);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return null;
      }

      throw error;
    }
  }

  findById(id: string): Promise<MessageDocument | null> {
    return this.messageModel.findOne({ _id: id, deletedAt: null }).exec();
  }

  findByNonce(
    authorId: string,
    nonce: string,
  ): Promise<MessageDocument | null> {
    return this.messageModel
      .findOne({
        'author.id': authorId,
        // * Without the type, MongoDB can't use the index and reads every message
        nonce: { $eq: nonce, $type: 'string' },
      })
      .exec();
  }

  edit(id: string, encryptedContent: string): Promise<MessageDocument | null> {
    return this.messageModel
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { encryptedContent, editedAt: new Date() },
        { returnDocument: 'after' },
      )
      .exec();
  }

  delete(id: string): Promise<MessageDocument | null> {
    return this.messageModel
      .findOneAndUpdate(
        { _id: id, deletedAt: null },
        { deletedAt: new Date(), $unset: { encryptedContent: 1 } },
      )
      .exec();
  }

  async deleteByChannel(channelId: string): Promise<void> {
    await this.messageModel.deleteMany({ channelId }).exec();
  }

  findLatest(
    channelId: string,
    limit: number,
    beforeSeq?: number,
  ): Promise<MessageDocument[]> {
    return this.messageModel
      .find({
        channelId,
        deletedAt: null,
        ...(beforeSeq && { seq: { $lt: beforeSeq } }),
      })
      .sort({ seq: -1 })
      .limit(limit)
      .exec();
  }
}
