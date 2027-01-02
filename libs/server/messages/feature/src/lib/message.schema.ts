import {
  ApiExtraModels,
  ApiProperty,
  ApiSchema,
  getSchemaPath,
} from '@nestjs/swagger';

import {
  IMAGE_TYPES,
  ImageContent,
  ImageType,
  Message,
  MessagePage,
  UnparsedMessage,
} from '@chatjar/infra';

import { ActorRefSchema } from '@chatjar/server/identity/feature';

import { TextContentDto } from './message.dto';

@ApiSchema({ name: 'ImageContent' })
export class ImageContentSchema implements ImageContent {
  @ApiProperty({ description: 'Can be empty', example: 'Our new office' })
  text!: string;

  @ApiProperty({ enum: IMAGE_TYPES })
  type!: ImageType;

  @ApiProperty({ example: 1280 })
  width!: number;

  @ApiProperty({ example: 720 })
  height!: number;
}

@ApiExtraModels(ImageContentSchema, TextContentDto)
@ApiSchema({ name: 'Message' })
export class MessageSchema implements UnparsedMessage {
  @ApiProperty({ example: '6b2397654dc85ab9a74ebadb' })
  id!: string;

  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  channelId!: string;

  @ApiProperty({
    description: 'Grows within a channel, use it for sorting and paging',
    example: 42,
  })
  seq!: number;

  @ApiProperty({
    type: String,
    description:
      '`text` or `image`. Treat any other kind as an unsupported message.',
    example: 'text',
  })
  kind!: Message['kind'];

  @ApiProperty()
  author!: ActorRefSchema;

  @ApiProperty({
    description: 'Its shape depends on `kind`',
    oneOf: [
      { $ref: getSchemaPath(TextContentDto) },
      { $ref: getSchemaPath(ImageContentSchema) },
    ],
  })
  content!: TextContentDto | ImageContentSchema;

  @ApiProperty({ type: String, nullable: true, example: 'reply-41' })
  nonce!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: string | null;
}

@ApiSchema({ name: 'MessagePage' })
export class MessagePageSchema implements MessagePage<MessageSchema> {
  @ApiProperty({ type: [MessageSchema], description: 'Oldest first' })
  messages!: MessageSchema[];

  @ApiProperty({ description: 'Whether there are older messages' })
  hasMore!: boolean;
}
