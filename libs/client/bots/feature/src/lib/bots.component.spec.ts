import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Observable, of, throwError } from 'rxjs';

import { Bot, BotExceptionKeys, CreatedBot } from '@chatjar/infra';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { BotService } from '@chatjar/client/bots/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { BotsComponent } from './bots.component';

const BOT: Bot = {
  id: 'bot-1',
  name: 'echo_bot',
  scopes: ['messages:read'],
  lastUsedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const setup = async () => {
  HTMLDialogElement.prototype.showModal = vi.fn();

  const botService = {
    getAll: vi.fn(() => of([BOT])),
    create: vi.fn(
      (): Observable<CreatedBot> => of({ bot: BOT, apiKey: 'cj_new' }),
    ),
    update: vi.fn((): Observable<Bot> => of(BOT)),
    replaceKey: vi.fn(() => of({ apiKey: 'cj_replaced' })),
    delete: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ReportCountService, useValue: { count: signal(0) } },
      { provide: BotService, useValue: botService },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(BotsComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const read = (selector: string) =>
    element.querySelector(selector)?.textContent?.trim();
  const click = async (text: string) => {
    [...element.querySelectorAll('button')]
      .find(({ textContent }) => textContent?.trim() === text)
      ?.click();
    await fixture.whenStable();
  };
  const name = element.querySelector('#bot-name') as HTMLInputElement;

  return { element, read, click, name, botService };
};

describe('BotsComponent', () => {
  it('creates a bot with the chosen scopes and shows its key', async () => {
    const { element, read, click, name, botService } = await setup();

    name.value = 'echo_bot';
    element.querySelector<HTMLElement>('.kd-toggle__input')?.click();
    await click('ui.bots.create');

    expect(botService.create).toHaveBeenCalledWith({
      name: 'echo_bot',
      scopes: ['messages:read', 'messages:write'],
    });
    expect(read('cj-copy-text code')).toBe('cj_new');
    expect(name.value).toBe('');
    expect(botService.getAll).toHaveBeenCalledTimes(2);
  });

  it('changes what a bot may do', async () => {
    const { element, click, botService } = await setup();

    await click('ui.bots.edit');
    const options = element.querySelectorAll<HTMLInputElement>(
      'cj-bot-dialog .kd-toggle__input',
    );

    expect([...options].map(({ checked }) => checked)).toEqual([
      false,
      true,
      false,
    ]);

    options[2].click();
    await click('ui.bots.save');

    expect(botService.update).toHaveBeenCalledWith('bot-1', {
      scopes: ['messages:read', 'messages:write'],
    });
    expect(botService.getAll).toHaveBeenCalledTimes(2);
    expect(element.querySelector('cj-bot-dialog')).toBeNull();
  });

  it('says why a permission could not be changed', async () => {
    const { read, click, botService } = await setup();
    botService.update.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { errorKeys: [BotExceptionKeys.ScopeInUse] },
          }),
      ),
    );

    await click('ui.bots.edit');
    await click('ui.bots.save');

    expect(read('cj-bot-dialog [role=alert]')).toBe(
      BotExceptionKeys.ScopeInUse,
    );
  });

  it('replaces a key', async () => {
    const { read, click, botService } = await setup();

    await click('ui.bots.new_key');

    expect(botService.replaceKey).toHaveBeenCalledWith('bot-1');
    expect(read('cj-copy-text code')).toBe('cj_replaced');
  });

  it('asks before deleting a bot', async () => {
    const { click, botService } = await setup();

    await click('ui.bots.delete');

    expect(botService.delete).not.toHaveBeenCalled();

    await click('ui.bots.delete_confirm');

    expect(botService.delete).toHaveBeenCalledWith('bot-1');
  });

  it('keeps the name when it is refused', async () => {
    const { read, click, name, botService } = await setup();
    botService.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { errorKeys: [BotExceptionKeys.NameTaken] },
          }),
      ),
    );

    name.value = 'echo_bot';
    await click('ui.bots.create');

    expect(read('[role=alert]')).toBe(BotExceptionKeys.NameTaken);
    expect(name.value).toBe('echo_bot');
  });
});
