import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

import { HydratedDocument } from 'mongoose';

import { UserRole } from '@chatjar/infra';

@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class UserEntity {
  @Prop({ required: true, unique: true })
  username!: string;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ type: String, required: true })
  role!: UserRole;

  @Prop({ required: true })
  needsSetup!: boolean;

  @Prop({ type: String, default: null, index: true, select: false })
  resetTokenHash!: string | null;

  @Prop({ type: Date, default: null, select: false })
  resetExpiresAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserDocument = HydratedDocument<UserEntity>;
export const UserSchema = SchemaFactory.createForClass(UserEntity);
