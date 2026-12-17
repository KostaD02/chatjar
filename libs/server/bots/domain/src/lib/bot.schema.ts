import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

import { ApiScope } from '@chatjar/infra';

@Schema({ collection: 'bots', timestamps: true, versionKey: false })
export class BotEntity {
  @Prop({ required: true, unique: true })
  name!: string;

  @Prop({ required: true, index: true })
  ownerId!: string;

  @Prop({ type: [String], required: true })
  scopes!: ApiScope[];

  @Prop({ required: true, unique: true, select: false })
  keyHash!: string;

  @Prop({ type: Date, default: null })
  lastUsedAt!: Date | null;

  createdAt!: Date;
}

export type BotDocument = HydratedDocument<BotEntity>;
export const BotSchema = SchemaFactory.createForClass(BotEntity);
