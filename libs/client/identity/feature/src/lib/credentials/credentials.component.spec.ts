import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { Subject } from 'rxjs';

import { ActorRef, Identity, IdentityExceptionKeys } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { CredentialsComponent, CredentialsMode } from './credentials.component';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const CREDENTIALS = { username: 'nino', password: 'correct horse' };

const setup = async (mode: CredentialsMode, actor: ActorRef | null = null) => {
  const response = new Subject<Identity>();
  const identity = {
    actor: signal(actor),
    signIn: vi.fn(() => response),
    signUp: vi.fn(() => response),
    setUp: vi.fn(() => response),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { mode } } } },
      { provide: IdentityService, useValue: identity },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(CredentialsComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const button = element.querySelector<HTMLElement>(
    '[type=submit]',
  ) as HTMLButtonElement;
  const submit = async (credentials: typeof CREDENTIALS) => {
    fixture.componentInstance.form.setValue(credentials);
    button.click();
    await fixture.whenStable();
  };

  return { fixture, element, button, submit, identity, response, navigate };
};

describe('CredentialsComponent', () => {
  it.each([
    ['sign_in', 'signIn'],
    ['sign_up', 'signUp'],
    ['setup', 'setUp'],
  ] as const)('sends the %s form once', async (mode, method) => {
    const { submit, button, identity, response, navigate } = await setup(mode);

    await submit(CREDENTIALS);

    expect(identity[method]).toHaveBeenCalledExactlyOnceWith(CREDENTIALS);
    expect(button.disabled).toBe(true);

    response.next({
      actor: null,
      needsSetup: false,
      isAdmin: false,
      ban: null,
      allowsGuests: true,
    });

    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('explains invalid fields without sending them', async () => {
    const { submit, element, identity } = await setup('sign_up');

    await submit({ username: 'no', password: 'short' });

    expect(identity.signUp).not.toHaveBeenCalled();
    expect(element.querySelector('#username-error')?.textContent).toContain(
      IdentityExceptionKeys.InvalidUsername,
    );
    expect(element.querySelector('#password-error')?.textContent).toContain(
      IdentityExceptionKeys.InvalidPassword,
    );
  });

  it('shows the error and allows another try', async () => {
    const { fixture, submit, element, button, response } =
      await setup('sign_in');

    await submit(CREDENTIALS);
    response.error(
      new HttpErrorResponse({
        status: 401,
        error: { errorKeys: [IdentityExceptionKeys.WrongCredentials] },
      }),
    );
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      IdentityExceptionKeys.WrongCredentials,
    );
    expect(button.disabled).toBe(false);
  });

  it('warns a guest that the nickname goes away', async () => {
    const { element } = await setup('sign_in', GUEST);

    expect(element.textContent).toContain('ui.account.drops_nickname');
  });

  it('shows the password on request', async () => {
    const { fixture, element } = await setup('sign_in');
    const password = element.querySelector('#password') as HTMLInputElement;

    expect(password.type).toBe('password');

    element.querySelector<HTMLElement>('cj-password-toggle button')?.click();
    await fixture.whenStable();

    expect(password.type).toBe('text');
  });
});
