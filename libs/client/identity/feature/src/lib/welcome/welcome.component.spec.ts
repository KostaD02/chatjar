import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Subject } from 'rxjs';

import { Identity, IdentityExceptionKeys } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { WelcomeComponent } from './welcome.component';

const GUEST: Identity = {
  actor: { kind: 'guest', id: '1', name: 'quiet-otter-4821' },
  needsSetup: false,
  isAdmin: false,
};

const setup = async () => {
  const response = new Subject<Identity>();

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: IdentityService, useValue: { joinAsGuest: () => response } },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(WelcomeComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const button = element.querySelector('button') as HTMLButtonElement;

  button.click();
  await fixture.whenStable();

  return { fixture, element, button, response, navigate };
};

describe('WelcomeComponent', () => {
  it('joins as a guest and opens the chat', async () => {
    const { button, response, navigate } = await setup();

    expect(button.disabled).toBe(true);
    expect(navigate).not.toHaveBeenCalled();

    response.next(GUEST);

    expect(navigate).toHaveBeenCalledWith('/chat');
  });

  it('shows the error and allows another try', async () => {
    const { fixture, element, button, response } = await setup();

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
});
