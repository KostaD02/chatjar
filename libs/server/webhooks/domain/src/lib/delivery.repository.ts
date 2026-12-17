import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { DeliveryDocument, DeliveryEntity } from './delivery.schema';

const LEASE_MS = 60 * 1000;

@Injectable()
export class DeliveryRepository {
  constructor(
    @InjectModel(DeliveryEntity.name)
    private readonly deliveryModel: Model<DeliveryEntity>,
  ) {}

  async create(
    webhookIds: string[],
    eventId: string,
    body: string,
  ): Promise<void> {
    const now = new Date();

    await this.deliveryModel.insertMany(
      webhookIds.map((webhookId) => ({
        webhookId,
        eventId,
        body,
        nextAttemptAt: now,
        createdAt: now,
      })),
    );
  }

  // * If this server dies while sending, another one takes over after the lease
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
