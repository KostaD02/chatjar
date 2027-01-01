import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { DmChannel } from '@chatjar/infra';

import {
  type ActorSession,
  Auth,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { ChannelParamsDto, DmDraftDto } from './channel.dto';
import { DmChannelSchema } from './channel.schema';
import { DmService } from './dm.service';

@ApiTags('Private chats')
@Controller()
@Auth('guest')
export class DmController {
  constructor(private readonly dmService: DmService) {}

  @Post('dms')
  @ApiOperation({
    summary: 'Open a private chat with a user or a bot',
    description: 'The other person only sees it after the first message.',
  })
  @ApiOkResponse({ type: DmChannelSchema })
  @ApiBadRequestResponse({
    description:
      'The username is not allowed, or it is your own. Possible errorKeys: `errors.identity.invalid_username`, `errors.channels.own_dm`.',
  })
  @ApiForbiddenResponse({
    description:
      "Guests and bots can't start private chats. Possible errorKeys: `errors.channels.needs_account`, `errors.bots.missing_scope`.",
  })
  @ApiNotFoundResponse({
    description:
      'There is no such user or bot. errorKey: `errors.channels.user_not_found`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many new chats in the last minute. errorKey: `errors.too_many_requests`.',
  })
  @HttpCode(HttpStatus.OK)
  open(
    @CurrentSession() { actor }: ActorSession,
    @Body() dto: DmDraftDto,
  ): Promise<DmChannel> {
    return this.dmService.open(actor, dto);
  }

  @Put('dms/:channelId/block')
  @ApiOperation({ summary: 'Block the other person' })
  @ApiNoContentResponse({
    description: 'Blocked. Nobody can write until you unblock them.',
  })
  @ApiNotFoundResponse({
    description:
      'You have no private chat with this ID. errorKey: `errors.channels.not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  block(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.setBlocked(actor, channelId, true);
  }

  @Delete('dms/:channelId/block')
  @ApiOperation({ summary: 'Unblock the other person' })
  @ApiNoContentResponse({ description: 'Unblocked.' })
  @ApiNotFoundResponse({
    description:
      'You have no private chat with this ID. errorKey: `errors.channels.not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  unblock(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.setBlocked(actor, channelId, false);
  }

  @Put('dms/:channelId/hide')
  @ApiOperation({ summary: 'Hide a private chat' })
  @ApiNoContentResponse({ description: 'Hidden until its next message.' })
  @ApiNotFoundResponse({
    description:
      'You have no private chat with this ID. errorKey: `errors.channels.not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  hide(
    @CurrentSession() { actor }: ActorSession,
    @Param() { channelId }: ChannelParamsDto,
  ): Promise<void> {
    return this.dmService.hide(actor, channelId);
  }
}
