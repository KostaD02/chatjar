import { randomUUID } from 'node:crypto';

import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { Message, MessagePage } from '@chatjar/infra';

import {
  ActorGuard,
  type ActorSession,
  CurrentSession,
  Scope,
} from '@chatjar/server/identity/feature';

import {
  ChannelParamsDto,
  MessageQueryDto,
  NewMessageDto,
} from './message.dto';
import { MessageService } from './message.service';

@Controller('channels/:channelId/messages')
@UseGuards(ActorGuard)
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Get()
  @Scope('messages:read')
  @Header('Cache-Control', 'no-store')
  list(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Query() { before }: MessageQueryDto,
  ): Promise<MessagePage> {
    return this.messageService.list(session, channelId, before);
  }

  @Post()
  @Scope('messages:write')
  create(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Body() { nonce = randomUUID(), kind, content }: NewMessageDto,
  ): Promise<Message> {
    return this.messageService.create(session, {
      channelId,
      nonce,
      message: { kind, content },
    });
  }
}
