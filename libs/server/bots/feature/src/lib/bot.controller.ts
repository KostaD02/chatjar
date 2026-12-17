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
  UseGuards,
} from '@nestjs/common';

import { ActorRef, ApiKey, Bot, CreatedBot } from '@chatjar/infra';

import {
  type ActorSession,
  AdminGuard,
  CurrentSession,
  UserGuard,
} from '@chatjar/server/identity/feature';

import { BotDraftDto, BotParamsDto } from './bot.dto';
import { BotService } from './bot.service';

@Controller()
export class BotController {
  constructor(private readonly botService: BotService) {}

  @Get('bots')
  @UseGuards(UserGuard)
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() { actor }: ActorSession): Promise<Bot[]> {
    return this.botService.list(actor.id);
  }

  @Post('bots')
  @UseGuards(UserGuard)
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentSession() { actor }: ActorSession,
    @Body() dto: BotDraftDto,
  ): Promise<CreatedBot> {
    return this.botService.create(actor.id, dto);
  }

  @Post('bots/:botId/key')
  @UseGuards(UserGuard)
  @Header('Cache-Control', 'no-store')
  replaceKey(
    @CurrentSession() { actor }: ActorSession,
    @Param() { botId }: BotParamsDto,
  ): Promise<ApiKey> {
    return this.botService.replaceKey(actor.id, botId);
  }

  @Delete('bots/:botId')
  @UseGuards(UserGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() { actor }: ActorSession,
    @Param() { botId }: BotParamsDto,
  ): Promise<void> {
    return this.botService.delete(actor.id, botId);
  }

  @Get('admin/bots/:botId/owner')
  @UseGuards(AdminGuard)
  findOwner(@Param() { botId }: BotParamsDto): Promise<ActorRef> {
    return this.botService.findOwner(botId);
  }
}
