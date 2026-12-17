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

import { Channel } from '@chatjar/infra';

import { ActorGuard, AdminGuard } from '@chatjar/server/identity/feature';

import { ChannelDraftDto, ChannelParamsDto } from './channel.dto';
import { ChannelService } from './channel.service';

@Controller()
export class ChannelController {
  constructor(private readonly channelService: ChannelService) {}

  @Get('channels')
  @UseGuards(ActorGuard)
  @Header('Cache-Control', 'no-store')
  list(): Promise<Channel[]> {
    return this.channelService.list();
  }

  @Post('admin/channels')
  @UseGuards(AdminGuard)
  create(@Body() dto: ChannelDraftDto): Promise<Channel> {
    return this.channelService.create(dto);
  }

  @Put('admin/channels/:channelId')
  @UseGuards(AdminGuard)
  rename(
    @Param() { channelId }: ChannelParamsDto,
    @Body() dto: ChannelDraftDto,
  ): Promise<Channel> {
    return this.channelService.rename(channelId, dto);
  }

  @Delete('admin/channels/:channelId')
  @UseGuards(AdminGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param() { channelId }: ChannelParamsDto): Promise<void> {
    return this.channelService.delete(channelId);
  }
}
