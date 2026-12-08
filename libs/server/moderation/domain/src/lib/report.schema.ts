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

  // * A copy, so the report still makes sense after the message is deleted
  @Prop({ type: SchemaTypes.Mixed, required: true })
  message!: Message;

  @Prop({ type: [SchemaTypes.Mixed], required: true })
  entries!: ReportEntry[];
}

export type ReportDocument = HydratedDocument<ReportEntity>;
export const ReportSchema = SchemaFactory.createForClass(ReportEntity);
