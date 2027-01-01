import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Subject } from 'rxjs';

import { IdentityExceptionKeys } from '@chatjar/infra';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { AccountComponent } from './account.component';

const CHANGE = { currentPassword: 'correct horse', newPassword: 'new horse' };

const setup = async () => {
  const response = new Subject<void>();
  const identity = {
    actor: signal({ kind: 'user', id: '2', name: 'nino' }),
    changePassword: vi.fn(() => response),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ReportCountService, useValue: { count: signal(0) } },
      { provide: IdentityService, useValue: identity },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(AccountComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const { form } = fixture.componentInstance;
  const submit = async (change: typeof CHANGE) => {
    form.setValue(change);
    element.querySelector<HTMLElement>('[type=submit]')?.click();
    await fixture.whenStable();
  };

  return { fixture, element, form, submit, identity, response };
};

describe('AccountComponent', () => {
  it('changes the password and clears the form', async () => {
    const { fixture, element, form, submit, identity, response } =
      await setup();

    await submit(CHANGE);

    expect(identity.changePassword).toHaveBeenCalledExactlyOnceWith(CHANGE);
    expect(element.querySelector('[role=status]')).toBeNull();

    response.next();
    response.complete();
    await fixture.whenStable();

    expect(element.querySelector('[role=status]')).not.toBeNull();
    expect(form.getRawValue()).toEqual({
      currentPassword: '',
      newPassword: '',
    });
  });

  it('keeps the form when the current password is wrong', async () => {
    const { fixture, element, form, submit, response } = await setup();

    await submit(CHANGE);
    response.error(
      new HttpErrorResponse({
        status: 400,
        error: { errorKeys: [IdentityExceptionKeys.WrongPassword] },
      }),
    );
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      IdentityExceptionKeys.WrongPassword,
    );
    expect(form.getRawValue()).toEqual(CHANGE);
  });

  it('does not send a short password', async () => {
    const { submit, identity } = await setup();

    await submit({ ...CHANGE, newPassword: 'short' });

    expect(identity.changePassword).not.toHaveBeenCalled();
  });
});
