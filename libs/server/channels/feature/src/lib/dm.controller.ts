import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { DmChannel } from '@chatjar/infra';

import {
  ActorGuard,
  type ActorSession,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { ChannelParamsDto, DmDraftDto } from './channel.dto';
import { DmService } from './dm.service';

@Controller()
@UseGuards(ActorGuard)
export class DmController {
  constructor(private readonly dmService: DmService) {}

  @Post('dms')
  @HttpCode(HttpStatus.OK)
  open(
    @CurrentSession() { actor }: ActorSession,
    @Body() dto: DmDraftDto,
  ): Promise<DmChannel> {
    return this.dmService.open(actor, dto);
  }

  @Put('dms/:channelId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  block(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.setBlocked(actor, channelId, true);
  }

  @Delete('dms/:channelId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  unblock(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.setBlocked(actor, channelId, false);
  }

  @Put('dms/:channelId/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  hide(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.hide(actor, channelId);
  }
}
