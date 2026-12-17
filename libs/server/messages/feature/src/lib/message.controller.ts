import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import { MessagePage } from '@chatjar/infra';

import {
  ActorGuard,
  type ActorSession,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { ChannelParamsDto, MessageQueryDto } from './message.dto';
import { MessageService } from './message.service';

@Controller('channels/:channelId/messages')
@UseGuards(ActorGuard)
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Query() { before }: MessageQueryDto,
  ): Promise<MessagePage> {
    return this.messageService.list(session, channelId, before);
  }
}
