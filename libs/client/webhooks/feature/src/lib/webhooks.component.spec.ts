import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Observable, of, throwError } from 'rxjs';

import {
  Bot,
  CreatedWebhook,
  Webhook,
  WebhookExceptionKeys,
} from '@chatjar/infra';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';
import { WebhookService } from '@chatjar/client/webhooks/data-access';

import { WebhooksComponent } from './webhooks.component';

const WEBHOOK: Webhook = {
  id: 'hook-1',
  url: 'https://example.com/hook',
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  events: ['message.created'],
  channelIds: [],
  isActive: true,
  lastDeliveredAt: null,
  lastFailure: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};
const CHANNELS = [
  { id: 'channel-1', type: 'room', name: 'Main' },
  { id: 'channel-2', type: 'dm', members: [] },
];

const setup = async (changes: Partial<Webhook> = {}, isAdmin = false) => {
  const webhookService = {
    getAll: vi.fn(() => of([{ ...WEBHOOK, ...changes }])),
    getChannels: () => of(CHANNELS),
    getBots: () => of([{ id: 'bot-1', name: 'echo_bot' }] as Bot[]),
    create: vi.fn(
      (): Observable<CreatedWebhook> =>
        of({ webhook: WEBHOOK, secret: 'whsec_new' }),
    ),
    test: vi.fn(() => of(undefined)),
    enable: vi.fn(() => of(undefined)),
    delete: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ReportCountService, useValue: { count: signal(0) } },
      { provide: WebhookService, useValue: webhookService },
      { provide: IdentityService, useValue: { isAdmin: signal(isAdmin) } },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(WebhooksComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const click = async (text: string) => {
    [...element.querySelectorAll<HTMLElement>('button, .kd-toggle')]
      .find(({ textContent }) => textContent?.trim() === text)
      ?.click();
    await fixture.whenStable();
  };
  const url = element.querySelector('#webhook-url') as HTMLInputElement;
  const bot = element.querySelector('#webhook-bot') as HTMLSelectElement;

  return { element, click, url, bot, webhookService };
};

describe('WebhooksComponent', () => {
  it('creates a webhook and shows its secret', async () => {
    const { element, click, url, bot, webhookService } = await setup();

    url.value = WEBHOOK.url;
    bot.value = 'bot-1';
    bot.dispatchEvent(new Event('change'));
    await click('Main');
    await click('ui.webhooks.create');

    expect(webhookService.create).toHaveBeenCalledWith({
      url: WEBHOOK.url,
      events: ['message.created'],
      channelIds: ['channel-1'],
      botId: 'bot-1',
    });
    expect(element.querySelector('cj-copy-text code')?.textContent).toBe(
      'whsec_new',
    );
    expect(url.value).toBe('');
  });

  it('sends what I see unless a bot is chosen', async () => {
    const { click, webhookService } = await setup();

    await click('ui.webhooks.create');

    expect(webhookService.create).toHaveBeenCalledWith(
      expect.objectContaining({ channelIds: [], botId: null }),
    );
  });

  it('only offers admins to follow who joins', async () => {
    const option = 'ui.webhooks.events.user_joined';

    expect((await setup()).element.textContent).not.toContain(option);
    TestBed.resetTestingModule();
    expect((await setup({}, true)).element.textContent).toContain(option);
  });

  it('explains what went wrong', async () => {
    const { element } = await setup({
      lastFailure: {
        reason: 'timeout',
        statusCode: null,
        failedAt: '2026-01-02T00:00:00.000Z',
      },
    });

    expect(element.querySelector('.webhooks__note--failing')).not.toBeNull();
    expect(element.textContent).toContain('ui.webhooks.reasons.timeout');
  });

  it('turns a webhook on again', async () => {
    const { element, click, webhookService } = await setup({ isActive: false });

    expect(element.textContent).toContain('ui.webhooks.off');
    expect(element.textContent).not.toContain('ui.webhooks.test');

    await click('ui.webhooks.enable');

    expect(webhookService.enable).toHaveBeenCalledWith('hook-1');
  });

  it('asks before deleting a webhook', async () => {
    const { click, webhookService } = await setup();

    await click('ui.webhooks.delete');
    expect(webhookService.delete).not.toHaveBeenCalled();

    await click('ui.webhooks.delete_confirm');
    expect(webhookService.delete).toHaveBeenCalledWith('hook-1');
  });

  it('keeps the address when it is refused', async () => {
    const { element, click, url, webhookService } = await setup();
    webhookService.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { errorKeys: [WebhookExceptionKeys.InvalidUrl] },
          }),
      ),
    );

    url.value = 'http://example.com';
    await click('ui.webhooks.create');

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      WebhookExceptionKeys.InvalidUrl,
    );
    expect(url.value).toBe('http://example.com');
  });
});
