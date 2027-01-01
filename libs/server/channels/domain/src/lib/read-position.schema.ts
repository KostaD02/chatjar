import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'read_positions', timestamps: true, versionKey: false })
export class ReadPositionEntity {
  @Prop({ required: true, unique: true })
  userId!: string;

  @Prop({ type: Map, of: Number, default: {} })
  seqs!: Map<string, number>;
}

export type ReadPositionDocument = HydratedDocument<ReadPositionEntity>;
export const ReadPositionSchema =
  SchemaFactory.createForClass(ReadPositionEntity);
