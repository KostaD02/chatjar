import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Observable, Subject, tap, throwError } from 'rxjs';

import { ActorRef, IdentityExceptionKeys } from '@chatjar/infra';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { WelcomeComponent } from './welcome.component';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };

const setup = async (initialActor: ActorRef | null = null) => {
  const actor = signal(initialActor);
  const response = new Subject<ActorRef | null>();
  const respond = (): Observable<ActorRef | null> =>
    response.pipe(tap((next) => actor.set(next)));
  const identity = {
    actor,
    joinAsGuest: vi.fn(respond),
    leave: vi.fn(respond),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: IdentityService, useValue: identity },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(WelcomeComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const button = () => element.querySelector('button') as HTMLButtonElement;
  const click = async () => {
    button().click();
    await fixture.whenStable();
  };
  const finish = async (next: ActorRef | null) => {
    response.next(next);
    response.complete();
    await fixture.whenStable();
  };

  return { element, button, click, finish, identity };
};

describe('WelcomeComponent', () => {
  it('joins as a guest and shows the nickname', async () => {
    const { element, button, click, finish } = await setup();

    await click();

    expect(button().disabled).toBe(true);

    await finish(GUEST);

    expect(button().disabled).toBe(false);
    expect(element.textContent).toContain(GUEST.name);
  });

  it('leaves and offers to join again', async () => {
    const { element, button, click, finish, identity } = await setup(GUEST);

    await click();
    await finish(null);

    expect(identity.leave).toHaveBeenCalledTimes(1);
    expect(element.textContent).not.toContain(GUEST.name);
    expect(button().textContent).toContain('ui.welcome.join');
  });

  it('shows the error and allows another try', async () => {
    const { element, button, click, identity } = await setup();
    const error = new HttpErrorResponse({
      status: 429,
      error: { errorKeys: [IdentityExceptionKeys.TooManyGuests] },
    });
    identity.joinAsGuest.mockReturnValue(throwError(() => error));

    await click();

    expect(element.querySelector('[role=alert]')?.textContent).toContain(
      IdentityExceptionKeys.TooManyGuests,
    );
    expect(button().disabled).toBe(false);
  });
});
