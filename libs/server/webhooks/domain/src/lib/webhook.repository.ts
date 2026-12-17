import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model, QueryFilter } from 'mongoose';

import { Audience } from '@chatjar/server/realtime/data-access';

import { LastFailure, WebhookDocument, WebhookEntity } from './webhook.schema';

export type NewWebhook = Pick<
  WebhookEntity,
  | 'ownerId'
  | 'actorId'
  | 'isAdmin'
  | 'url'
  | 'encryptedSecret'
  | 'events'
  | 'channelIds'
>;

@Injectable()
export class WebhookRepository {
  constructor(
    @InjectModel(WebhookEntity.name)
    private readonly webhookModel: Model<WebhookEntity>,
  ) {}

  create(webhook: NewWebhook): Promise<WebhookDocument> {
    return this.webhookModel.create(webhook);
  }

  findByOwner(ownerId: string): Promise<WebhookDocument[]> {
    return this.webhookModel.find({ ownerId }).sort({ _id: 1 }).exec();
  }

  findWithSecret(id: string): Promise<WebhookDocument | null> {
    return this.webhookModel.findById(id).select('+encryptedSecret').exec();
  }

  // * Only messages can be filtered by channel
  findListeners(
    type: WebhookEntity['events'][number],
    channelId: string | null,
    audience: Audience | null,
  ): Promise<WebhookDocument[]> {
    const conditions: QueryFilter<WebhookEntity>[] = [];

    if (type === 'message.created') {
      conditions.push({
        $or: [{ channelIds: { $size: 0 } }, { channelIds: channelId }],
      });
    }

    if (audience) {
      conditions.push({
        $or: [
          { actorId: { $in: audience.actorIds } },
          ...(audience.includesAdmins ? [{ isAdmin: true }] : []),
        ],
      });
    }

    return this.webhookModel
      .find({
        events: type,
        isActive: true,
        ...(conditions.length && { $and: conditions }),
      })
      .exec();
  }

  async markDelivered(id: string): Promise<void> {
    await this.webhookModel
      .updateOne(
        { _id: id },
        {
          lastDeliveredAt: new Date(),
          lastFailure: null,
          $unset: { failingSince: 1 },
        },
      )
      .exec();
  }

  async markFailed(id: string, lastFailure: LastFailure): Promise<void> {
    await this.webhookModel
      .updateOne(
        { _id: id },
        { lastFailure, $min: { failingSince: lastFailure.failedAt } },
      )
      .exec();
  }

  // * One refused event isn't enough when others got through in the meantime
  async disableIfFailingSince(id: string, date: Date): Promise<void> {
    await this.webhookModel
      .updateOne({ _id: id, failingSince: { $lte: date } }, { isActive: false })
      .exec();
  }

  async enable(id: string, ownerId: string): Promise<boolean> {
    const { matchedCount } = await this.webhookModel
      .updateOne(
        { _id: id, ownerId },
        {
          isActive: true,
          lastFailure: null,
          $unset: { failingSince: 1 },
        },
      )
      .exec();

    return matchedCount > 0;
  }

  exists(id: string, ownerId: string): Promise<boolean> {
    return this.webhookModel
      .exists({ _id: id, ownerId })
      .exec()
      .then((found) => !!found);
  }

  async delete(id: string, ownerId: string): Promise<boolean> {
    const { deletedCount } = await this.webhookModel
      .deleteOne({ _id: id, ownerId })
      .exec();

    return deletedCount > 0;
  }

  async deleteByActor(actorId: string): Promise<void> {
    await this.webhookModel.deleteMany({ actorId }).exec();
  }
}
