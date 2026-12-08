import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { type ActorRef } from '@chatjar/infra';

import { ActorGuard, CurrentActor } from '@chatjar/server/identity/feature';

import { MessageParamsDto, ReportDraftDto } from './moderation.dto';
import { ReportService } from './report.service';

@Controller('messages/:messageId/reports')
@UseGuards(ActorGuard)
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  create(
    @CurrentActor() actor: ActorRef,
    @Param() { messageId }: MessageParamsDto,
    @Body() dto: ReportDraftDto,
  ): Promise<void> {
    return this.reportService.create(actor, messageId, dto);
  }
}
