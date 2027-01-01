import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';

import { ActorRef, Channel, RoomChannel } from '@chatjar/infra';

import {
  ActorGuard,
  type ActorSession,
  Auth,
  CurrentSession,
  Scope,
} from '@chatjar/server/identity/feature';

import {
  ChannelDraftDto,
  ChannelParamsDto,
  ChannelUpdateDto,
  MemberParamsDto,
} from './channel.dto';
import { DmChannelSchema, RoomChannelSchema } from './channel.schema';
import { ChannelService } from './channel.service';
import { MemberService } from './member.service';

@ApiExtraModels(RoomChannelSchema, DmChannelSchema)
@Controller()
export class ChannelController {
  constructor(
    private readonly channelService: ChannelService,
    private readonly memberService: MemberService,
  ) {}

  @Get('channels')
  @Scope('channels:read')
  @ApiTags('Channels')
  @ApiOperation({
    summary: 'List the channels and private messages the bot can see',
  })
  @ApiOkResponse({
    schema: {
      type: 'array',
      items: {
        oneOf: [
          { $ref: getSchemaPath(RoomChannelSchema) },
          { $ref: getSchemaPath(DmChannelSchema) },
        ],
      },
    },
  })
  @UseGuards(ActorGuard)
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() session: ActorSession): Promise<Channel[]> {
    return this.channelService.list(session);
  }

  @Post('admin/channels')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Create a channel' })
  @ApiCreatedResponse({ type: RoomChannelSchema })
  @ApiBadRequestResponse({
    description:
      'The name is empty or too long. errorKey: `errors.channels.invalid_name`.',
  })
  @ApiConflictResponse({
    description:
      'Another channel has this name. errorKey: `errors.channels.name_taken`.',
  })
  @Auth('admin')
  create(@Body() dto: ChannelDraftDto): Promise<RoomChannel> {
    return this.channelService.create(dto);
  }

  @Put('admin/channels/:channelId')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Rename a channel, or change who can see it' })
  @ApiOkResponse({ type: RoomChannelSchema })
  @ApiBadRequestResponse({
    description:
      'The name is empty or too long. errorKey: `errors.channels.invalid_name`.',
  })
  @ApiForbiddenResponse({
    description:
      'The main channel always stays open. errorKey: `errors.channels.main_channel`.',
  })
  @ApiNotFoundResponse({
    description:
      'There is no such channel. errorKey: `errors.channels.not_found`.',
  })
  @ApiConflictResponse({
    description:
      'Another channel has this name. errorKey: `errors.channels.name_taken`.',
  })
  @Auth('admin')
  update(
    @Param() { channelId }: ChannelParamsDto,
    @Body() dto: ChannelUpdateDto,
  ): Promise<RoomChannel> {
    return this.channelService.update(channelId, dto);
  }

  @Delete('admin/channels/:channelId')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Delete a channel with all its messages' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiForbiddenResponse({
    description:
      "The main channel can't be deleted. errorKey: `errors.channels.main_channel`.",
  })
  @ApiNotFoundResponse({
    description:
      'There is no such channel. errorKey: `errors.channels.not_found`.',
  })
  @Auth('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param() { channelId }: ChannelParamsDto): Promise<void> {
    return this.channelService.delete(channelId);
  }

  @Get('admin/channels/:channelId/members')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'List the members of a channel' })
  @ApiOkResponse({ description: 'Body: `[{ kind, id, name }]`.' })
  @ApiNotFoundResponse({
    description:
      'There is no such channel. errorKey: `errors.channels.not_found`.',
  })
  @Auth('admin')
  @Header('Cache-Control', 'no-store')
  listMembers(@Param() { channelId }: ChannelParamsDto): Promise<ActorRef[]> {
    return this.memberService.list(channelId);
  }

  @Put('admin/channels/:channelId/members/:userId')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Add a user or a bot to a channel' })
  @ApiNoContentResponse({ description: 'Added.' })
  @ApiBadRequestResponse({
    description:
      'There is no such user or bot. errorKey: `errors.channels.invalid_member`.',
  })
  @ApiNotFoundResponse({
    description:
      'There is no such channel. errorKey: `errors.channels.not_found`.',
  })
  @Auth('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  addMember(@Param() { channelId, userId }: MemberParamsDto): Promise<void> {
    return this.memberService.add(channelId, userId);
  }

  @Delete('admin/channels/:channelId/members/:userId')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Remove someone from a channel' })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiNotFoundResponse({
    description:
      'There is no such channel. errorKey: `errors.channels.not_found`.',
  })
  @Auth('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(@Param() { channelId, userId }: MemberParamsDto): Promise<void> {
    return this.memberService.remove(channelId, userId);
  }
}
