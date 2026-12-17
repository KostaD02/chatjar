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
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';

import { ActorRef, Channel, RoomChannel } from '@chatjar/infra';

import {
  ActorGuard,
  type ActorSession,
  AdminGuard,
  CurrentSession,
  Scope,
} from '@chatjar/server/identity/feature';

import {
  ChannelDraftDto,
  ChannelParamsDto,
  ChannelRenameDto,
  MemberParamsDto,
} from './channel.dto';
import { DmChannelSchema, RoomChannelSchema } from './channel.schema';
import { ChannelService } from './channel.service';
import { MemberService } from './member.service';

@ApiTags('Channels')
@ApiExtraModels(RoomChannelSchema, DmChannelSchema)
@Controller()
export class ChannelController {
  constructor(
    private readonly channelService: ChannelService,
    private readonly memberService: MemberService,
  ) {}

  @Get('channels')
  @Scope('channels:read')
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
  @UseGuards(AdminGuard)
  create(@Body() dto: ChannelDraftDto): Promise<RoomChannel> {
    return this.channelService.create(dto);
  }

  @Put('admin/channels/:channelId')
  @UseGuards(AdminGuard)
  rename(
    @Param() { channelId }: ChannelParamsDto,
    @Body() dto: ChannelRenameDto,
  ): Promise<RoomChannel> {
    return this.channelService.rename(channelId, dto);
  }

  @Delete('admin/channels/:channelId')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param() { channelId }: ChannelParamsDto): Promise<void> {
    return this.channelService.delete(channelId);
  }

  @Get('admin/channels/:channelId/members')
  @UseGuards(AdminGuard)
  @Header('Cache-Control', 'no-store')
  listMembers(@Param() { channelId }: ChannelParamsDto): Promise<ActorRef[]> {
    return this.memberService.list(channelId);
  }

  @Put('admin/channels/:channelId/members/:userId')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  addMember(@Param() { channelId, userId }: MemberParamsDto): Promise<void> {
    return this.memberService.add(channelId, userId);
  }

  @Delete('admin/channels/:channelId/members/:userId')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(@Param() { channelId, userId }: MemberParamsDto): Promise<void> {
    return this.memberService.remove(channelId, userId);
  }
}
