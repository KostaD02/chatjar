import { HttpStatus, Injectable, Logger, ValidationPipe } from '@nestjs/common';

import {
  AckFrame,
  BotExceptionKeys,
  CommonExceptionKeys,
  ErrorFrame,
  ExceptionStatusKeys,
  MESSAGE_LIMITS,
} from '@chatjar/infra';

import {
  createValidationPipe,
  ExceptionService,
  toExceptionBody,
} from '@chatjar/server/infra/core';

import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageService } from '@chatjar/server/messages/feature';

import { SendMessageFrameDto } from './send-message-frame.dto';

@Injectable()
export class FrameHandler {
  private readonly logger = new Logger(FrameHandler.name);
  private readonly validationPipe: ValidationPipe;

  constructor(
    private readonly messageService: MessageService,
    private readonly exceptionService: ExceptionService,
  ) {
    this.validationPipe = createValidationPipe(exceptionService);
  }

  async handle(
    session: ActorSession,
    data: string,
  ): Promise<AckFrame | ErrorFrame> {
    const frame = this.parse(data);

    try {
      const { channelId, nonce, message } = await this.validate(frame);
      this.assertCanWrite(session);

      const created = await this.messageService.create(session, {
        channelId,
        nonce,
        message,
      });

      return { type: 'ack', nonce, message: created };
    } catch (error) {
      return this.toErrorFrame(error, this.readNonce(frame));
    }
  }

  private assertCanWrite({ bot }: ActorSession): void {
    if (bot && !bot.scopes.includes('messages:write')) {
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'This needs the messages:write scope',
        [BotExceptionKeys.MissingScope],
      );
    }
  }

  private parse(data: string): Record<string, unknown> | null {
    try {
      const frame: unknown = JSON.parse(data);

      return typeof frame === 'object' && !Array.isArray(frame)
        ? (frame as Record<string, unknown> | null)
        : null;
    } catch {
      return null;
    }
  }

  private validate(
    frame: Record<string, unknown> | null,
  ): Promise<SendMessageFrameDto> {
    if (!frame) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Frames must be JSON objects',
        [CommonExceptionKeys.InvalidJson],
      );
    }

    return this.validationPipe.transform(frame, {
      type: 'body',
      metatype: SendMessageFrameDto,
    });
  }

  private readNonce(frame: Record<string, unknown> | null): string | null {
    const nonce = frame?.['nonce'];

    return typeof nonce === 'string' &&
      nonce.length <= MESSAGE_LIMITS.NONCE_LENGTH
      ? nonce
      : null;
  }

  private toErrorFrame(error: unknown, nonce: string | null): ErrorFrame {
    const { statusCode, errorKeys, message } = toExceptionBody(error);

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(error instanceof Error ? error.stack : error);
    }

    return { type: 'error', nonce, errorKeys, message };
  }
}
