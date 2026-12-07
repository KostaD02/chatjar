import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'guests', timestamps: true, versionKey: false })
export class GuestEntity {
  @Prop({ required: true, unique: true })
  nickname!: string;

  @Prop({ required: true, unique: true, select: false })
  tokenHash!: string;

  @Prop({ required: true, expires: 0 })
  expiresAt!: Date;
}

export type GuestDocument = HydratedDocument<GuestEntity>;
export const GuestSchema = SchemaFactory.createForClass(GuestEntity);
