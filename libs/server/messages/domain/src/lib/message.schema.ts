import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument, SchemaTypes } from 'mongoose';

import { ActorKind, ActorRef, Message, MessageKind } from '@chatjar/infra';

@Schema({ _id: false })
class AuthorEntity implements ActorRef {
  @Prop({ type: String, required: true })
  kind!: ActorKind;

  @Prop({ required: true })
  id!: string;

  @Prop({ required: true })
  name!: string;
}

const AuthorSchema = SchemaFactory.createForClass(AuthorEntity);

@Schema({
  collection: 'messages',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class MessageEntity {
  @Prop({ required: true })
  channelId!: string;

  @Prop({ required: true })
  seq!: number;

  @Prop({ type: String, required: true })
  kind!: MessageKind;

  @Prop({ type: AuthorSchema, required: true })
  author!: ActorRef;

  @Prop({ type: SchemaTypes.Mixed, required: true })
  content!: Message['content'];

  @Prop({ type: String, default: null })
  nonce!: string | null;

  // * A deleted message keeps its nonce, so sending it again can't bring it back
  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  @Prop({ type: Date, default: null })
  editedAt!: Date | null;

  createdAt!: Date;
}

export type MessageDocument = HydratedDocument<MessageEntity>;
export const MessageSchema = SchemaFactory.createForClass(MessageEntity);

MessageSchema.index({ channelId: 1, seq: -1 }, { unique: true });
MessageSchema.index(
  { 'author.id': 1, nonce: 1 },
  { unique: true, partialFilterExpression: { nonce: { $type: 'string' } } },
);
