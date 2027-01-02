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
  ParseFilePipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';

import {
  IMAGE_LIMITS,
  IMAGE_TYPES,
  Message,
  MessagePage,
} from '@chatjar/infra';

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
  NewImageDto,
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

  @Post('image')
  @Scope('messages:write')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { files: 1, fileSize: IMAGE_LIMITS.BYTES },
    }),
  )
  @ApiOperation({ summary: 'Send an image' })
  @ApiConsumes('multipart/form-data')
  @ApiCreatedResponse({ type: MessageSchema })
  @ApiBadRequestResponse({ type: ErrorSchema })
  @ApiForbiddenResponse({
    type: ErrorSchema,
    description: "Guests can't send images",
  })
  @ApiPayloadTooLargeResponse({
    type: ErrorSchema,
    description: 'Over 5 MB, or over 8000 pixels on one side',
  })
  @ApiUnsupportedMediaTypeResponse({
    type: ErrorSchema,
    description: 'Not a PNG, JPEG, WebP or GIF image',
  })
  createImage(
    @CurrentSession() session: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
    @Body() { nonce, text }: NewImageDto,
    @UploadedFile(new ParseFilePipe()) { buffer }: { buffer: Buffer },
  ): Promise<Message> {
    return this.messageService.createImage(session, {
      channelId,
      nonce: nonce ?? randomUUID(),
      text: text ?? '',
      data: buffer,
    });
  }

  @Get(':messageId/image')
  @Scope('messages:read')
  @ApiOperation({ summary: 'Get the image of a message' })
  @ApiOkResponse({
    content: Object.fromEntries(
      IMAGE_TYPES.map((type) => [
        type,
        { schema: { type: 'string', format: 'binary' } },
      ]),
    ),
  })
  @ApiNotFoundResponse({
    type: ErrorSchema,
    description:
      'The message is gone or has no image, or its channel is not visible',
  })
  @Header('Cache-Control', 'private, max-age=86400, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  getImage(
    @CurrentSession() session: ActorSession,
    @Param() { channelId, messageId }: MessageParamsDto,
  ): Promise<StreamableFile> {
    return this.messageService.openImage(session, channelId, messageId);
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
