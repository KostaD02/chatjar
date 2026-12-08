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

import { Page, Report, ReportCount, Restriction } from '@chatjar/infra';

import { AdminGuard } from '@chatjar/server/identity/feature';
import { MessageService } from '@chatjar/server/messages/feature';

import {
  ActorParamsDto,
  MessageParamsDto,
  PageQueryDto,
  ReportParamsDto,
  RestrictionDraftDto,
} from './moderation.dto';
import { ReportService } from './report.service';
import { RestrictionService } from './restriction.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class ModerationController {
  constructor(
    private readonly restrictionService: RestrictionService,
    private readonly reportService: ReportService,
    private readonly messageService: MessageService,
  ) {}

  @Get('restrictions')
  @Header('Cache-Control', 'no-store')
  listRestrictions(
    @Query() { before }: PageQueryDto,
  ): Promise<Page<Restriction>> {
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

  @Get('reports')
  @Header('Cache-Control', 'no-store')
  listReports(@Query() { before }: PageQueryDto): Promise<Page<Report>> {
    return this.reportService.list(before);
  }

  @Get('reports/count')
  @Header('Cache-Control', 'no-store')
  countReports(): Promise<ReportCount> {
    return this.reportService.count();
  }

  @Delete('reports/:reportId')
  @HttpCode(HttpStatus.NO_CONTENT)
  resolveReport(@Param() { reportId }: ReportParamsDto): Promise<void> {
    return this.reportService.resolve(reportId);
  }

  @Delete('messages/:messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMessage(@Param() { messageId }: MessageParamsDto): Promise<void> {
    return this.messageService.delete(messageId);
  }
}
