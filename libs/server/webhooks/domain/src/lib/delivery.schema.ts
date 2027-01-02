import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

// * Restoring a backup empties this collection, so old events aren't sent again
@Schema({ collection: 'webhook_deliveries', versionKey: false })
export class DeliveryEntity {
  @Prop({ required: true, index: true })
  webhookId!: string;

  @Prop({ required: true })
  eventId!: string;

  @Prop({ required: true })
  encryptedBody!: string;

  @Prop({ default: 0 })
  attempts!: number;

  @Prop({ required: true })
  nextAttemptAt!: Date;

  @Prop({ required: true })
  createdAt!: Date;
}

export type DeliveryDocument = HydratedDocument<DeliveryEntity>;
export const DeliverySchema = SchemaFactory.createForClass(DeliveryEntity);

DeliverySchema.index({ nextAttemptAt: 1, webhookId: 1 });
