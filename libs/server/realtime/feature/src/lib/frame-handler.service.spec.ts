import 'reflect-metadata';

import { Logger } from '@nestjs/common';

import {
  BotExceptionKeys,
  CommonExceptionKeys,
  ExceptionStatusKeys,
  MESSAGE_LIMITS,
  MessageExceptionKeys,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageService } from '@chatjar/server/messages/feature';

import { FrameHandler } from './frame-handler.service';

const SESSION: ActorSession = {
  id: 'guest-1',
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  isAdmin: false,
};

const FRAME = {
  type: 'message.send',
  channelId: '6b16e265eeb4de40d6ed1f97',
  nonce: 'nonce-1',
  message: { kind: 'text', content: { text: 'hello' } },
};

const withText = (text: unknown) => ({
  ...FRAME,
  message: { kind: 'text', content: { text } },
});

const setup = () => {
  const messageService = { create: vi.fn().mockResolvedValue({ seq: 1 }) };
  const handler = new FrameHandler(
    messageService as unknown as MessageService,
    new ExceptionService(),
  );

  return { handler, messageService };
};

describe('FrameHandler', () => {
  it('refuses a bot that may only read', async () => {
    const { handler, messageService } = setup();
    const bot = { ownerId: 'user-1', scopes: ['messages:read' as const] };

    expect(
      await handler.handle({ ...SESSION, bot }, JSON.stringify(FRAME)),
    ).toMatchObject({
      type: 'error',
      nonce: 'nonce-1',
      errorKeys: [BotExceptionKeys.MissingScope],
    });
    expect(messageService.create).not.toHaveBeenCalled();
  });

  it('sends the message and acknowledges it', async () => {
    const { handler, messageService } = setup();

    const reply = await handler.handle(
      SESSION,
      JSON.stringify(withText('  hello  ')),
    );

    expect(reply).toEqual({
      type: 'ack',
      nonce: 'nonce-1',
      message: { seq: 1 },
    });
    expect(messageService.create).toHaveBeenCalledWith(SESSION, {
      channelId: FRAME.channelId,
      nonce: FRAME.nonce,
      message: FRAME.message,
    });
  });

  it.each(['nope', '5', 'null', '[]'])(
    'refuses a frame that is not an object: %s',
    async (data) => {
      const { handler } = setup();

      expect(await handler.handle(SESSION, data)).toMatchObject({
        type: 'error',
        nonce: null,
        errorKeys: [CommonExceptionKeys.InvalidJson],
      });
    },
  );

  it.each<[string, object, string]>([
    [
      'an unknown frame type',
      { ...FRAME, type: 'message.edit' },
      CommonExceptionKeys.InvalidValue,
    ],
    [
      'an unsupported kind',
      { ...FRAME, message: { kind: 'image', content: { url: '/a.png' } } },
      MessageExceptionKeys.UnsupportedKind,
    ],
    ['blank text', withText(' \n '), MessageExceptionKeys.Empty],
    ['invisible text', withText('​'), MessageExceptionKeys.Empty],
    [
      'long text',
      withText('a'.repeat(MESSAGE_LIMITS.TEXT_LENGTH + 1)),
      MessageExceptionKeys.TooLong,
    ],
    [
      'an array as the message',
      { ...FRAME, message: [] },
      CommonExceptionKeys.InvalidValue,
    ],
    [
      'an array as the content',
      { ...FRAME, message: { kind: 'text', content: [{ text: 'hi' }] } },
      CommonExceptionKeys.InvalidValue,
    ],
  ])('refuses %s', async (_, frame, errorKey) => {
    const { handler, messageService } = setup();

    const reply = await handler.handle(SESSION, JSON.stringify(frame));

    expect(reply).toMatchObject({ type: 'error', nonce: 'nonce-1' });
    expect(reply).toHaveProperty(['errorKeys', 0], errorKey);
    expect(messageService.create).not.toHaveBeenCalled();
  });

  it('logs unexpected errors and hides their details', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { handler, messageService } = setup();
    messageService.create.mockRejectedValue(new Error('db secret'));

    expect(await handler.handle(SESSION, JSON.stringify(FRAME))).toEqual({
      type: 'error',
      nonce: 'nonce-1',
      errorKeys: [ExceptionStatusKeys.InternalServerError],
      message: 'Internal server error',
    });
    expect(logSpy).toHaveBeenCalledTimes(1);

    logSpy.mockRestore();
  });
});
