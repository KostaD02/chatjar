import { ApiProperty, ApiSchema } from '@nestjs/swagger';

import { ActorKind, ActorRef } from '@chatjar/infra';

@ApiSchema({ name: 'Actor' })
export class ActorRefSchema implements ActorRef {
  @ApiProperty({
    type: String,
    description: '`guest`, `user` or `bot`',
    example: 'user',
  })
  kind!: ActorKind;

  @ApiProperty({ example: '6b2396eaceb33450162c7a4c' })
  id!: string;

  @ApiProperty({ example: 'nino' })
  name!: string;
}
