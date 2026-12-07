import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'sessions', timestamps: true, versionKey: false })
export class SessionEntity {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true, unique: true, select: false })
  tokenHash!: string;

  @Prop({ required: true, expires: 0 })
  expiresAt!: Date;
}

export type SessionDocument = HydratedDocument<SessionEntity>;
export const SessionSchema = SchemaFactory.createForClass(SessionEntity);
