import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { ActorRef, ApiKey, Bot, CreatedBot } from '@chatjar/infra';

import {
  ActorRefSchema,
  type ActorSession,
  Auth,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { BotDraftDto, BotParamsDto, BotUpdateDto } from './bot.dto';
import { BotService } from './bot.service';

@Controller()
export class BotController {
  constructor(private readonly botService: BotService) {}

  @Get('bots')
  @ApiTags('Bots')
  @ApiOperation({ summary: 'List your bots' })
  @ApiOkResponse({
    description: 'Body: `[{ id, name, scopes, lastUsedAt, createdAt }]`.',
  })
  @Auth('user')
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() { actor }: ActorSession): Promise<Bot[]> {
    return this.botService.list(actor.id);
  }

  @Post('bots')
  @ApiTags('Bots')
  @ApiOperation({ summary: 'Create a bot' })
  @ApiCreatedResponse({
    description: 'Body: `{ bot, apiKey }`. The key is never shown again.',
  })
  @ApiBadRequestResponse({
    description:
      'The name is not allowed, or there are no scopes. Possible errorKeys: `errors.bots.invalid_name`, `errors.bots.no_scopes`.',
  })
  @ApiForbiddenResponse({
    description: 'You already have 5 bots. errorKey: `errors.bots.too_many`.',
  })
  @ApiConflictResponse({
    description:
      'Another bot has this name. errorKey: `errors.bots.name_taken`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'The previous request is still running. errorKey: `errors.too_many_requests`.',
  })
  @Auth('user')
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentSession() { actor }: ActorSession,
    @Body() dto: BotDraftDto,
  ): Promise<CreatedBot> {
    return this.botService.create(actor.id, dto);
  }

  @Patch('bots/:botId')
  @ApiTags('Bots')
  @ApiOperation({ summary: 'Change what a bot is allowed to do' })
  @ApiOkResponse({
    description:
      'Body: `{ id, name, scopes, lastUsedAt, createdAt }`. Works right away, the key stays the same.',
  })
  @ApiBadRequestResponse({
    description: 'There are no scopes. errorKey: `errors.bots.no_scopes`.',
  })
  @ApiNotFoundResponse({
    description:
      'You have no bot with this ID. errorKey: `errors.bots.not_found`.',
  })
  @ApiConflictResponse({
    description:
      'A webhook of this bot needs a scope you left out. errorKey: `errors.bots.scope_in_use`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'The previous request is still running. errorKey: `errors.too_many_requests`.',
  })
  @Auth('user')
  update(
    @CurrentSession() { actor }: ActorSession,
    @Param() { botId }: BotParamsDto,
    @Body() dto: BotUpdateDto,
  ): Promise<Bot> {
    return this.botService.update(actor.id, botId, dto);
  }

  @Post('bots/:botId/key')
  @ApiTags('Bots')
  @ApiOperation({ summary: 'Replace the key of a bot' })
  @ApiCreatedResponse({
    description: 'Body: `{ apiKey }`. The old key stops working right away.',
  })
  @ApiNotFoundResponse({
    description:
      'You have no bot with this ID. errorKey: `errors.bots.not_found`.',
  })
  @Auth('user')
  @Header('Cache-Control', 'no-store')
  replaceKey(
    @CurrentSession() { actor }: ActorSession,
    @Param() { botId }: BotParamsDto,
  ): Promise<ApiKey> {
    return this.botService.replaceKey(actor.id, botId);
  }

  @Delete('bots/:botId')
  @ApiTags('Bots')
  @ApiOperation({ summary: 'Delete a bot' })
  @ApiNoContentResponse({
    description: 'Deleted with its webhooks. Its messages stay.',
  })
  @ApiNotFoundResponse({
    description:
      'You have no bot with this ID. errorKey: `errors.bots.not_found`.',
  })
  @Auth('user')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() { actor }: ActorSession,
    @Param() { botId }: BotParamsDto,
  ): Promise<void> {
    return this.botService.delete(actor.id, botId);
  }

  @Get('admin/bots/:botId/owner')
  @ApiTags('Admin')
  @ApiOperation({ summary: 'Find who owns a bot' })
  @ApiOkResponse({ type: ActorRefSchema })
  @ApiNotFoundResponse({
    description:
      'There is no bot with this ID. errorKey: `errors.bots.not_found`.',
  })
  @Auth('admin')
  findOwner(@Param() { botId }: BotParamsDto): Promise<ActorRef> {
    return this.botService.findOwner(botId);
  }
}
