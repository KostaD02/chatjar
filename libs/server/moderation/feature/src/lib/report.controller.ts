import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import {
  type ActorSession,
  Auth,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { MessageParamsDto, ReportDraftDto } from './moderation.dto';
import { ReportService } from './report.service';

@ApiTags('Reports')
@Controller('messages/:messageId/reports')
@Auth('guest')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  @Post()
  @ApiOperation({ summary: 'Report a message to the admins' })
  @ApiNoContentResponse({ description: 'Reported.' })
  @ApiForbiddenResponse({
    description:
      'Not possible while muted, or for bots. Possible errorKeys: `errors.identity.restricted`, `errors.bots.missing_scope`.',
  })
  @ApiNotFoundResponse({
    description:
      "The message is gone, or you can't see its channel. Possible errorKeys: `errors.messages.deleted`, `errors.channels.not_found`.",
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many reports in the last minute. errorKey: `errors.too_many_requests`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  create(
    @CurrentSession() session: ActorSession,
    @Param() { messageId }: MessageParamsDto,
    @Body() dto: ReportDraftDto,
  ): Promise<void> {
    return this.reportService.create(session, messageId, dto);
  }
}
