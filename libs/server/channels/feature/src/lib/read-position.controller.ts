import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';

import { ReadPositions } from '@chatjar/infra';

import {
  type ActorSession,
  CurrentSession,
  UserGuard,
} from '@chatjar/server/identity/feature';

import { ChannelParamsDto, ReadPositionDto } from './channel.dto';
import { ReadPositionService } from './read-position.service';

@Controller()
@UseGuards(UserGuard)
export class ReadPositionController {
  constructor(private readonly readPositionService: ReadPositionService) {}

  @Get('read-positions')
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() session: ActorSession): Promise<ReadPositions> {
    return this.readPositionService.list(session);
  }

  @Put('read-positions/:channelId')
  @HttpCode(HttpStatus.NO_CONTENT)
  markRead(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Body() { seq }: ReadPositionDto,
  ): Promise<void> {
    return this.readPositionService.markRead(session, channelId, seq);
  }
}
