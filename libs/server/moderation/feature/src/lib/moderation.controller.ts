import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { Page, Restriction } from '@chatjar/infra';

import { AdminGuard } from '@chatjar/server/identity/feature';
import { MessageService } from '@chatjar/server/messages/feature';

import {
  ActorParamsDto,
  MessageParamsDto,
  RestrictionDraftDto,
  RestrictionQueryDto,
} from './moderation.dto';
import { RestrictionService } from './restriction.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class ModerationController {
  constructor(
    private readonly restrictionService: RestrictionService,
    private readonly messageService: MessageService,
  ) {}

  @Get('restrictions')
  @Header('Cache-Control', 'no-store')
  list(@Query() { before }: RestrictionQueryDto): Promise<Page<Restriction>> {
    return this.restrictionService.list(before);
  }

  @Put('restrictions/:actorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  restrict(
    @Param() { actorId }: ActorParamsDto,
    @Body() dto: RestrictionDraftDto,
  ): Promise<void> {
    return this.restrictionService.restrict(actorId, dto);
  }

  @Delete('restrictions/:actorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  lift(@Param() { actorId }: ActorParamsDto): Promise<void> {
    return this.restrictionService.lift(actorId);
  }

  @Delete('messages/:messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMessage(@Param() { messageId }: MessageParamsDto): Promise<void> {
    return this.messageService.delete(messageId);
  }
}
