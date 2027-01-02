import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { encryptPlainValues } from '@chatjar/server/infra/data-access';

import { DeliveryDocument, DeliveryEntity } from './delivery.schema';

const LEASE_MS = 60 * 1000;

@Injectable()
export class DeliveryRepository {
  constructor(
    @InjectModel(DeliveryEntity.name)
    private readonly deliveryModel: Model<DeliveryEntity>,
  ) {}

  encryptPlain(encrypt: (body: unknown) => string): Promise<void> {
    return encryptPlainValues(
      this.deliveryModel,
      'body',
      'encryptedBody',
      encrypt,
    );
  }

  async create(
    webhookIds: string[],
    eventId: string,
    encryptedBody: string,
  ): Promise<void> {
    const now = new Date();

    await this.deliveryModel.insertMany(
      webhookIds.map((webhookId) => ({
        webhookId,
        eventId,
        encryptedBody,
        nextAttemptAt: now,
        createdAt: now,
      })),
    );
  }

  claim(busyWebhookIds: string[]): Promise<DeliveryDocument | null> {
    const now = Date.now();

    return this.deliveryModel
      .findOneAndUpdate(
        {
          nextAttemptAt: { $lte: new Date(now) },
          webhookId: { $nin: busyWebhookIds },
        },
        {
          $inc: { attempts: 1 },
          $set: { nextAttemptAt: new Date(now + LEASE_MS) },
        },
        { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
      )
      .exec();
  }

  async postpone(id: string, nextAttemptAt: Date): Promise<void> {
    await this.deliveryModel.updateOne({ _id: id }, { nextAttemptAt }).exec();
  }

  async delete(id: string): Promise<void> {
    await this.deliveryModel.deleteOne({ _id: id }).exec();
  }
}
