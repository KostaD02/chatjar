import { Prop, raw, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

import { WebhookEventType, WebhookFailureReason } from '@chatjar/infra';

export interface LastFailure {
  reason: WebhookFailureReason;
  statusCode: number | null;
  failedAt: Date;
}

@Schema({ collection: 'webhooks', timestamps: true, versionKey: false })
export class WebhookEntity {
  @Prop({ required: true, index: true })
  ownerId!: string;

  // * It sees what this user or bot sees
  @Prop({ required: true, index: true })
  actorId!: string;

  @Prop({ required: true })
  isAdmin!: boolean;

  @Prop({ required: true })
  url!: string;

  @Prop({ required: true, select: false })
  encryptedSecret!: string;

  @Prop({ type: [String], required: true, index: true })
  events!: WebhookEventType[];

  @Prop({ type: [String], required: true })
  channelIds!: string[];

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ type: Date, default: null })
  lastDeliveredAt!: Date | null;

  @Prop({
    type: raw({ reason: String, statusCode: Number, failedAt: Date }),
    default: null,
    _id: false,
  })
  lastFailure!: LastFailure | null;

  @Prop({ type: Date })
  failingSince?: Date;

  createdAt!: Date;
}

export type WebhookDocument = HydratedDocument<WebhookEntity>;
export const WebhookSchema = SchemaFactory.createForClass(WebhookEntity);
