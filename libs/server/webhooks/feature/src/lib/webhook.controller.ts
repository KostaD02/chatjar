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

import { CreatedWebhook, Webhook } from '@chatjar/infra';

import {
  type ActorSession,
  CurrentSession,
  UserGuard,
} from '@chatjar/server/identity/feature';

import { WebhookDraftDto, WebhookParamsDto } from './webhook.dto';
import { WebhookService } from './webhook.service';

@Controller('webhooks')
@UseGuards(UserGuard)
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentSession() { actor }: ActorSession): Promise<Webhook[]> {
    return this.webhookService.list(actor.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  create(
    @CurrentSession() session: ActorSession,
    @Body() dto: WebhookDraftDto,
  ): Promise<CreatedWebhook> {
    return this.webhookService.create(session, dto);
  }

  @Post(':webhookId/test')
  @HttpCode(HttpStatus.NO_CONTENT)
  test(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.test(actor.id, webhookId);
  }

  @Post(':webhookId/enable')
  @HttpCode(HttpStatus.NO_CONTENT)
  enable(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.enable(actor.id, webhookId);
  }

  @Delete(':webhookId')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentSession() { actor }: ActorSession,
    @Param() { webhookId }: WebhookParamsDto,
  ): Promise<void> {
    return this.webhookService.delete(actor.id, webhookId);
  }
}
