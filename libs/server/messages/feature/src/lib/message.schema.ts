import { ApiProperty, ApiSchema } from '@nestjs/swagger';

import { MessagePage, TextMessage } from '@chatjar/infra';

import { ActorRefSchema } from '@chatjar/server/identity/feature';

import { TextContentDto } from './message.dto';

@ApiSchema({ name: 'Message' })
export class MessageSchema implements TextMessage {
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
      'Only `text` for now. Treat any other kind as an unsupported message.',
    example: 'text',
  })
  kind!: 'text';

  @ApiProperty()
  author!: ActorRefSchema;

  @ApiProperty({ description: 'Its shape depends on `kind`' })
  content!: TextContentDto;

  @ApiProperty({ type: String, nullable: true, example: 'reply-41' })
  nonce!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: string | null;
}

@ApiSchema({ name: 'MessagePage' })
export class MessagePageSchema implements MessagePage {
  @ApiProperty({ type: [MessageSchema], description: 'Oldest first' })
  messages!: MessageSchema[];

  @ApiProperty({ description: 'Whether there are older messages' })
  hasMore!: boolean;
}
