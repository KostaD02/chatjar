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
  StreamableFile,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { Page, Report, ReportCount, Restriction } from '@chatjar/infra';

import { Auth } from '@chatjar/server/identity/feature';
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

@ApiTags('Admin')
@Controller('admin')
@Auth('admin')
export class ModerationController {
  constructor(
    private readonly restrictionService: RestrictionService,
    private readonly reportService: ReportService,
    private readonly messageService: MessageService,
  ) {}

  @Get('restrictions')
  @ApiOperation({ summary: 'List muted and banned people, 50 at a time' })
  @ApiOkResponse({ description: 'Body: `{ items, hasMore }`, newest first.' })
  @Header('Cache-Control', 'no-store')
  listRestrictions(
    @Query() { before }: PageQueryDto,
  ): Promise<Page<Restriction>> {
    return this.restrictionService.list(before);
  }

  @Put('restrictions/:actorId')
  @ApiOperation({ summary: 'Mute or ban someone' })
  @ApiNoContentResponse({
    description: 'Muted or banned. It replaces an earlier mute or ban.',
  })
  @ApiForbiddenResponse({
    description:
      "Only for admins, and admins can't be muted or banned. Possible errorKeys: `errors.forbidden`, `errors.moderation.admin_target`.",
  })
  @ApiNotFoundResponse({
    description:
      'Nobody with this ID exists anymore. errorKey: `errors.moderation.actor_not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  restrict(
    @Param() { actorId }: ActorParamsDto,
    @Body() dto: RestrictionDraftDto,
  ): Promise<void> {
    return this.restrictionService.restrict(actorId, dto);
  }

  @Delete('restrictions/:actorId')
  @ApiOperation({ summary: 'Lift a mute or ban' })
  @ApiNoContentResponse({ description: 'Lifted.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  lift(@Param() { actorId }: ActorParamsDto): Promise<void> {
    return this.restrictionService.lift(actorId);
  }

  @Get('reports')
  @ApiOperation({ summary: 'List reported messages, 50 at a time' })
  @ApiOkResponse({
    description:
      'Body: `{ items, hasMore }`, newest first. Each message has one report with everyone who reported it.',
  })
  @Header('Cache-Control', 'no-store')
  listReports(@Query() { before }: PageQueryDto): Promise<Page<Report>> {
    return this.reportService.list(before);
  }

  @Get('reports/count')
  @ApiOperation({ summary: 'Count open reports' })
  @ApiOkResponse({ description: 'Body: `{ count }`.' })
  @Header('Cache-Control', 'no-store')
  countReports(): Promise<ReportCount> {
    return this.reportService.count();
  }

  @Get('reports/:reportId/image')
  @ApiOperation({ summary: 'Get the image of a reported message' })
  @ApiOkResponse({ description: 'The image as it was when it was reported.' })
  @ApiNotFoundResponse({
    description:
      'The report is resolved or has no image. errorKey: `errors.not_found`.',
  })
  @Header('Cache-Control', 'private, max-age=86400, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  getReportImage(
    @Param() { reportId }: ReportParamsDto,
  ): Promise<StreamableFile> {
    return this.reportService.openImage(reportId);
  }

  @Delete('reports/:reportId')
  @ApiOperation({ summary: 'Resolve a report' })
  @ApiNoContentResponse({ description: 'Resolved. The message stays.' })
  @HttpCode(HttpStatus.NO_CONTENT)
  resolveReport(@Param() { reportId }: ReportParamsDto): Promise<void> {
    return this.reportService.resolve(reportId);
  }

  @Delete('messages/:messageId')
  @ApiOperation({ summary: 'Delete a message' })
  @ApiNoContentResponse({ description: 'Deleted for everyone.' })
  @ApiNotFoundResponse({
    description:
      'The message is already gone. errorKey: `errors.messages.deleted`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMessage(@Param() { messageId }: MessageParamsDto): Promise<void> {
    return this.messageService.delete(messageId);
  }
}
