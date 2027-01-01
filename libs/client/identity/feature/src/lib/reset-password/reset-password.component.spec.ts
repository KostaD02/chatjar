import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { Subject } from 'rxjs';

import { ActorRef, Identity, IdentityExceptionKeys } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { ResetPasswordComponent } from './reset-password.component';

const USER: ActorRef = { kind: 'user', id: '2', name: 'nino' };

const setup = async () => {
  const response = new Subject<Identity>();
  const identity = {
    actor: signal(null),
    resetPassword: vi.fn(() => response),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { fragment: 'token' } },
      },
      { provide: IdentityService, useValue: identity },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(ResetPasswordComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const submit = async (password: string) => {
    fixture.componentInstance.form.setValue({ password });
    element.querySelector<HTMLElement>('[type=submit]')?.click();
    await fixture.whenStable();
  };

  return { fixture, element, submit, identity, response, navigate };
};

describe('ResetPasswordComponent', () => {
  it('uses the token from the link and removes it from the history', async () => {
    const { submit, identity, response, navigate } = await setup();

    await submit('battery staple');

    expect(identity.resetPassword).toHaveBeenCalledExactlyOnceWith({
      token: 'token',
      password: 'battery staple',
    });

    response.next({
      actor: USER,
      needsSetup: false,
      isAdmin: false,
      ban: null,
      allowsGuests: true,
    });

    expect(navigate).toHaveBeenCalledWith('/', { replaceUrl: true });
  });

  it('shows that the link has expired', async () => {
    const { fixture, element, submit, response } = await setup();

    await submit('battery staple');
    response.error(
      new HttpErrorResponse({
        status: 400,
        error: { errorKeys: [IdentityExceptionKeys.InvalidResetLink] },
      }),
    );
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      IdentityExceptionKeys.InvalidResetLink,
    );
  });

  it('does not send a short password', async () => {
    const { submit, identity } = await setup();

    await submit('short');

    expect(identity.resetPassword).not.toHaveBeenCalled();
  });
});
