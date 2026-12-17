import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

// * Backups leave this collection out, so a restore never sends old events again
@Schema({ collection: 'webhook_deliveries', versionKey: false })
export class DeliveryEntity {
  @Prop({ required: true, index: true })
  webhookId!: string;

  @Prop({ required: true })
  eventId!: string;

  @Prop({ required: true })
  body!: string;

  @Prop({ default: 0 })
  attempts!: number;

  @Prop({ required: true, index: true })
  nextAttemptAt!: Date;

  @Prop({ required: true })
  createdAt!: Date;
}

export type DeliveryDocument = HydratedDocument<DeliveryEntity>;
export const DeliverySchema = SchemaFactory.createForClass(DeliveryEntity);
