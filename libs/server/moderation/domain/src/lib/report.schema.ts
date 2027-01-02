import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument, SchemaTypes } from 'mongoose';

import { Message, ReportEntry } from '@chatjar/infra';

@Schema({
  collection: 'reports',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class ReportEntity {
  @Prop({ required: true, unique: true })
  messageId!: string;

  @Prop({ type: SchemaTypes.Mixed, required: true })
  message!: Omit<Message, 'content'>;

  @Prop({ required: true })
  encryptedContent!: string;

  @Prop({ type: [SchemaTypes.Mixed], required: true })
  entries!: ReportEntry[];
}

export type ReportDocument = HydratedDocument<ReportEntity>;
export const ReportSchema = SchemaFactory.createForClass(ReportEntity);
