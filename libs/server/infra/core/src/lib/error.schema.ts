import { ApiProperty, ApiSchema } from '@nestjs/swagger';

import {
  ErrorKey,
  ExceptionStatusKey,
  HttpExceptionResponse,
} from '@chatjar/infra';

@ApiSchema({ name: 'Error' })
export class ErrorSchema implements HttpExceptionResponse {
  @ApiProperty({ example: 403 })
  statusCode!: number;

  @ApiProperty({ type: String, example: 'errors.forbidden' })
  error!: ExceptionStatusKey;

  @ApiProperty({
    type: [String],
    description: 'What went wrong, stable enough to build on',
    example: ['errors.bots.missing_scope'],
  })
  errorKeys!: ErrorKey[];

  @ApiProperty({
    description: 'For people reading logs, can change at any time',
    example: 'This needs the messages:write scope',
  })
  message!: string;

  @ApiProperty({ example: '/api/channels' })
  path!: string;

  @ApiProperty({ format: 'date-time' })
  timestamp!: string;
}
