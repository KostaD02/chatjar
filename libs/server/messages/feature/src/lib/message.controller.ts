import { randomUUID } from 'node:crypto';

import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { Message, MessagePage } from '@chatjar/infra';

import { ErrorSchema } from '@chatjar/server/infra/core';

import {
  ActorGuard,
  type ActorSession,
  CurrentSession,
  Scope,
} from '@chatjar/server/identity/feature';

import {
  ChannelParamsDto,
  MessageParamsDto,
  MessageQueryDto,
  MessageUpdateDto,
  NewMessageDto,
} from './message.dto';
import { MessagePageSchema, MessageSchema } from './message.schema';
import { MessageService } from './message.service';

@ApiTags('Messages')
@ApiNotFoundResponse({
  type: ErrorSchema,
  description: "The channel doesn't exist, or the bot can't see it",
})
@Controller('channels/:channelId/messages')
@UseGuards(ActorGuard)
export class MessageController {
  constructor(private readonly messageService: MessageService) {}

  @Get()
  @Scope('messages:read')
  @ApiOperation({ summary: 'Read the latest messages, 50 at a time' })
  @ApiOkResponse({ type: MessagePageSchema })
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
  @ApiOperation({ summary: 'Send a message' })
  @ApiCreatedResponse({ type: MessageSchema })
  @ApiBadRequestResponse({ type: ErrorSchema })
  create(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Body() { nonce, kind, content }: NewMessageDto,
  ): Promise<Message> {
    return this.messageService.create(session, {
      channelId,
      nonce: nonce ?? randomUUID(),
      message: { kind, content },
    });
  }

  @Patch(':messageId')
  @Scope('messages:write')
  @ApiOperation({ summary: 'Edit the text of your own message' })
  @ApiOkResponse({ type: MessageSchema })
  @ApiBadRequestResponse({ type: ErrorSchema })
  @ApiForbiddenResponse({
    type: ErrorSchema,
    description: 'Someone else wrote this message',
  })
  @ApiNotFoundResponse({
    type: ErrorSchema,
    description: 'The message is gone, or its channel is not visible',
  })
  edit(
    @CurrentSession() session: ActorSession,
    @Param() { channelId, messageId }: MessageParamsDto,
    @Body() dto: MessageUpdateDto,
  ): Promise<Message> {
    return this.messageService.edit(session, channelId, messageId, dto);
  }

  @Delete(':messageId')
  @Scope('messages:write')
  @ApiOperation({ summary: 'Delete your own message' })
  @ApiNoContentResponse({ description: 'Deleted for everyone' })
  @ApiForbiddenResponse({
    type: ErrorSchema,
    description: 'Someone else wrote this message',
  })
  @ApiNotFoundResponse({
    type: ErrorSchema,
    description: 'The message is gone, or its channel is not visible',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() session: ActorSession,
    @Param() { channelId, messageId }: MessageParamsDto,
  ): Promise<void> {
    return this.messageService.deleteOwn(session, channelId, messageId);
  }
}
