import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { BotExceptionKeys } from '@chatjar/infra';

import { BotDraftDto } from './bot.dto';

const validate = (changes: object) =>
  validateSync(
    plainToInstance(BotDraftDto, {
      name: 'echo_bot',
      scopes: ['messages:read'],
      ...changes,
    }),
  ).flatMap(({ constraints }) => Object.values(constraints ?? {}));

describe('BotDraftDto', () => {
  it.each(['echo_bot', ' Echo_BOT ', 'a_bot'])('accepts %s', (name) => {
    expect(validate({ name })).toEqual([]);
  });

  it.each([
    'echo',
    '_bot',
    'bot',
    '1_bot',
    'echo_bot2',
    'abcdefghijklmnopq_bot',
  ])('refuses %s', (name) => {
    expect(validate({ name })).toEqual([BotExceptionKeys.InvalidName]);
  });

  it.each([
    [['everything']],
    [['messages:read', 'messages:read']],
    ['messages:read'],
  ])('refuses the scopes %j', (scopes) => {
    expect(validate({ scopes })).not.toEqual([]);
  });

  it('asks for at least one scope', () => {
    expect(validate({ scopes: [] })).toEqual([BotExceptionKeys.NoScopes]);
  });
});
