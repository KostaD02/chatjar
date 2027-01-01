import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ReadPositions } from '@chatjar/infra';

import {
  type ActorSession,
  Auth,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { ChannelParamsDto, ReadPositionDto } from './channel.dto';
import { ReadPositionService } from './read-position.service';

@ApiTags('Read positions')
@Controller()
@Auth('user')
export class ReadPositionController {
  constructor(private readonly readPositionService: ReadPositionService) {}

  @Get('read-positions')
  @ApiOperation({ summary: 'Load how far you have read' })
  @ApiOkResponse({
    description: 'Body: channel IDs mapped to the last `seq` you read there.',
  })
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() session: ActorSession): Promise<ReadPositions> {
    return this.readPositionService.list(session);
  }

  @Put('read-positions/:channelId')
  @ApiOperation({ summary: 'Mark a channel as read' })
  @ApiNoContentResponse({
    description: 'Saved. An older `seq` changes nothing.',
  })
  @ApiNotFoundResponse({
    description:
      "There is no such channel, or you can't see it. errorKey: `errors.channels.not_found`.",
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  markRead(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Body() { seq }: ReadPositionDto,
  ): Promise<void> {
    return this.readPositionService.markRead(session, channelId, seq);
  }
}
