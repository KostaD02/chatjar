import { ApiProperty, ApiSchema } from '@nestjs/swagger';

import { DmChannel, RoomChannel } from '@chatjar/infra';

import { ActorRefSchema } from '@chatjar/server/identity/feature';

class ChannelBaseSchema {
  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  id!: string;

  @ApiProperty({ description: 'The `seq` of its newest message', example: 42 })
  lastSeq!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When its newest message was sent, null before the first one',
  })
  lastMessageAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

@ApiSchema({ name: 'RoomChannel' })
export class RoomChannelSchema
  extends ChannelBaseSchema
  implements RoomChannel
{
  @ApiProperty({ type: String, example: 'room' })
  type!: 'room';

  @ApiProperty({ example: 'main' })
  slug!: string;

  @ApiProperty({ example: 'Main' })
  name!: string;

  @ApiProperty({ description: 'True for the one channel that always exists' })
  isMain!: boolean;

  @ApiProperty({ description: 'Only its members can see it' })
  isRestricted!: boolean;
}

@ApiSchema({ name: 'DmChannel' })
export class DmChannelSchema extends ChannelBaseSchema implements DmChannel {
  @ApiProperty({ type: String, example: 'dm' })
  type!: 'dm';

  @ApiProperty({ type: [ActorRefSchema] })
  members!: ActorRefSchema[];

  @ApiProperty({ description: 'Whether you blocked the other person' })
  isBlocked!: boolean;
}
