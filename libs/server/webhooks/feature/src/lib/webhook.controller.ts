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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

import { CreatedWebhook, Webhook } from '@chatjar/infra';

import {
  type ActorSession,
  Auth,
  CurrentSession,
} from '@chatjar/server/identity/feature';

import { WebhookDraftDto, WebhookParamsDto } from './webhook.dto';
import { WebhookService } from './webhook.service';

@ApiTags('Webhooks')
@Controller('webhooks')
@Auth('user')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Get()
  @ApiOperation({ summary: 'List your webhooks' })
  @ApiOkResponse({
    description:
      'Body: `[{ id, url, actor, events, channelIds, isActive, lastDeliveredAt, lastFailure, createdAt }]`.',
  })
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() { actor }: ActorSession): Promise<Webhook[]> {
    return this.webhookService.list(actor.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a webhook' })
  @ApiCreatedResponse({
    description:
      'Body: `{ webhook, secret }`. The secret is never shown again.',
  })
  @ApiBadRequestResponse({
    description:
      'The address is not allowed, or there are no events. Possible errorKeys: `errors.webhooks.invalid_url`, `errors.webhooks.private_address`, `errors.webhooks.no_events`.',
  })
  @ApiForbiddenResponse({
    description:
      'Only for registered users with at most 5 webhooks each, and the events must be visible to you or your bot. Possible errorKeys: `errors.forbidden`, `errors.webhooks.too_many`, `errors.webhooks.admins_only`, `errors.bots.missing_scope`.',
  })
  @ApiNotFoundResponse({
    description:
      'There is no such bot or channel. Possible errorKeys: `errors.bots.not_found`, `errors.channels.not_found`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'The previous request is still running. errorKey: `errors.too_many_requests`.',
  })
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentSession() session: ActorSession,
    @Body() dto: WebhookDraftDto,
  ): Promise<CreatedWebhook> {
    return this.webhookService.create(session, dto);
  }

  @Post(':webhookId/test')
  @ApiOperation({ summary: 'Send a test event' })
  @ApiNoContentResponse({ description: 'The `ping` event is on its way.' })
  @ApiNotFoundResponse({
    description:
      'You have no webhook with this ID. errorKey: `errors.webhooks.not_found`.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Too many tests in the last minute. errorKey: `errors.too_many_requests`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  test(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.test(actor.id, webhookId);
  }

  @Post(':webhookId/enable')
  @ApiOperation({ summary: 'Turn a webhook back on after too many failures' })
  @ApiNoContentResponse({ description: 'Turned on.' })
  @ApiNotFoundResponse({
    description:
      'You have no webhook with this ID. errorKey: `errors.webhooks.not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  enable(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.enable(actor.id, webhookId);
  }

  @Delete(':webhookId')
  @ApiOperation({ summary: 'Delete a webhook' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({
    description:
      'You have no webhook with this ID. errorKey: `errors.webhooks.not_found`.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.delete(actor.id, webhookId);
  }
}
