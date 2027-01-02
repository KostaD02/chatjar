import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

// * A file has the same id as the message or report it belongs to
@Schema({ collection: 'files', versionKey: false })
export class FileEntity {
  @Prop({ type: String, default: null, index: true })
  channelId!: string | null;

  @Prop({ required: true })
  encryptedData!: Buffer;
}

export type FileDocument = HydratedDocument<FileEntity>;
export const FileSchema = SchemaFactory.createForClass(FileEntity);
