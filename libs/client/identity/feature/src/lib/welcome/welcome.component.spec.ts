import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Subject } from 'rxjs';

import { Ban, Identity, IdentityExceptionKeys } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { WelcomeComponent } from './welcome.component';

const GUEST: Identity = {
  actor: { kind: 'guest', id: '1', name: 'quiet-otter-4821' },
  needsSetup: false,
  isAdmin: false,
  ban: null,
  allowsGuests: true,
};

const setup = async (ban: Ban | null = null, allowsGuests = true) => {
  const response = new Subject<Identity>();

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: IdentityService,
        useValue: {
          allowsGuests: signal(allowsGuests),
          ban: signal(ban),
          joinAsGuest: () => response,
        },
      },
      {
        provide: I18nService,
        useValue: {
          locale: signal('en-GB'),
          translate: (key: string, params?: { date: string }) =>
            [key, params?.date].join(' ').trim(),
        },
      },
    ],
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(WelcomeComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const button = element.querySelector('button') as HTMLButtonElement;

  return { fixture, element, button, response, navigate };
};

const setupJoining = async () => {
  const context = await setup();

  context.button.click();
  await context.fixture.whenStable();

  return context;
};

describe('WelcomeComponent', () => {
  it('joins as a guest and opens the chat', async () => {
    const { button, response, navigate } = await setupJoining();

    expect(button.disabled).toBe(true);
    expect(navigate).not.toHaveBeenCalled();

    response.next(GUEST);

    expect(navigate).toHaveBeenCalledWith('/chat');
  });

  it('shows the error and allows another try', async () => {
    const { fixture, element, button, response } = await setupJoining();

    response.error(
      new HttpErrorResponse({
        status: 429,
        error: { errorKeys: [IdentityExceptionKeys.TooManyGuests] },
      }),
    );
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toContain(
      IdentityExceptionKeys.TooManyGuests,
    );
    expect(button.disabled).toBe(false);
  });

  it('asks for an account when guests are turned off', async () => {
    const { element, button } = await setup(null, false);

    expect(button).toBeNull();
    expect(element.textContent).toContain('ui.welcome.account_hint');
    expect(element.querySelector('[href="/sign-up"]')).not.toBeNull();
  });

  it.each([
    [null, 'ui.welcome.banned'],
    [
      new Date(2026, 0, 1, 9, 5).toISOString(),
      'ui.welcome.banned_until 1 Jan 2026, 09:05',
    ],
  ])('tells the banned until when (%s)', async (expiresAt, text) => {
    const { element, button } = await setup({ expiresAt });

    expect(element.querySelector('[role=status]')?.textContent?.trim()).toBe(
      text,
    );
    expect(button).toBeNull();
    expect(element.querySelector('[href="/sign-up"]')).toBeNull();
    expect(element.querySelector('[href="/sign-in"]')).not.toBeNull();
  });
});
