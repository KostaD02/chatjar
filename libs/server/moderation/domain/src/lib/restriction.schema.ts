import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

import { ActorKind, RestrictionType } from '@chatjar/infra';

@Schema({ collection: 'restrictions', timestamps: true, versionKey: false })
export class RestrictionEntity {
  @Prop({ required: true, unique: true })
  actorId!: string;

  @Prop({ type: String, required: true })
  actorKind!: ActorKind;

  @Prop({ required: true })
  actorName!: string;

  @Prop({ type: String, required: true })
  type!: RestrictionType;

  @Prop({ type: Date, default: null, expires: 0 })
  expiresAt!: Date | null;
}

export type RestrictionDocument = HydratedDocument<RestrictionEntity>;
export const RestrictionSchema =
  SchemaFactory.createForClass(RestrictionEntity);
