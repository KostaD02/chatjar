import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

import { Channel } from '@chatjar/infra';

@Schema({ collection: 'channels', timestamps: true, versionKey: false })
export class ChannelEntity {
  @Prop({ type: String, required: true })
  type!: Channel['type'];

  @Prop({ required: true, unique: true })
  slug!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  isMain!: boolean;

  @Prop({ required: true })
  isRestricted!: boolean;

  @Prop({ type: [String], required: true, index: true })
  memberIds!: string[];

  @Prop({ type: [String], required: true })
  blockedBy!: string[];

  // * People who opened a DM that has no messages yet
  @Prop({ type: [String], required: true })
  openedBy!: string[];

  // * People who hid a DM until its next message
  @Prop({ type: [String], default: [] })
  hiddenBy!: string[];

  @Prop({ required: true })
  lastSeq!: number;

  @Prop({ type: Date, default: null })
  lastMessageAt!: Date | null;

  createdAt!: Date;
}

export type ChannelDocument = HydratedDocument<ChannelEntity>;
export const ChannelSchema = SchemaFactory.createForClass(ChannelEntity);

// * Listing channels would read every DM without it
ChannelSchema.index({ type: 1 });
