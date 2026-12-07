import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { of, throwError } from 'rxjs';

import { ActorRef, ExceptionStatusKeys } from '@chatjar/infra';

import { ChatService } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { ChatComponent } from './chat.component';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const USER: ActorRef = { kind: 'user', id: '2', name: 'nino' };

const setup = async (current = GUEST, isAdmin = false) => {
  const actor = signal<ActorRef | null>(current);
  const isConnected = signal(true);
  const identity = {
    actor,
    isAdmin: signal(isAdmin),
    leave: vi.fn(() => {
      actor.set(null);
      return of(undefined);
    }),
  };
  const chat = {
    isConnected,
    channel: signal({ name: 'Main' }),
    messages: signal([]),
    outbox: signal([]),
    hasMore: signal(false),
    isLoaded: signal(true),
    isLoadingOlder: signal(false),
    historyErrorKey: signal(null),
    send: vi.fn(),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: IdentityService, useValue: identity },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  }).overrideComponent(ChatComponent, {
    set: { providers: [{ provide: ChatService, useValue: chat }] },
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(ChatComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const leave = async () => {
    element.querySelector<HTMLElement>('#leave button')?.click();
    await fixture.whenStable();
  };

  return { fixture, element, leave, identity, chat, isConnected, navigate };
};

describe('ChatComponent', () => {
  it('shows the channel, the nickname and the connection state', async () => {
    const { fixture, element, isConnected } = await setup();
    const status = () => element.querySelector('[role=status]')?.textContent;

    expect(element.querySelector('h1')?.textContent).toBe('Main');
    expect(element.textContent).toContain(GUEST.name);
    expect(status()).toContain('ui.chat.connected');

    isConnected.set(false);
    await fixture.whenStable();

    expect(status()).toContain('ui.chat.connecting');
  });

  it('sends what was typed', async () => {
    const { fixture, chat } = await setup();

    fixture.componentInstance.send('hello');

    expect(chat.send).toHaveBeenCalledWith('hello');
  });

  it('goes back to the welcome page after leaving', async () => {
    const { leave, navigate } = await setup();

    expect(navigate).not.toHaveBeenCalled();

    await leave();

    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('lets a user sign out and open their account', async () => {
    const { element, identity, navigate } = await setup(USER);

    expect(element.querySelector('.chat__name')?.getAttribute('href')).toBe(
      '/account',
    );

    element.querySelector<HTMLElement>('.chat__identity button')?.click();
    TestBed.tick();

    expect(identity.leave).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it.each([true, false])(
    'shows the admin link only to an admin (%s)',
    async (isAdmin) => {
      const { element } = await setup(USER, isAdmin);

      expect(!!element.querySelector('[href="/admin"]')).toBe(isAdmin);
    },
  );

  it('stays and shows the error when leaving fails', async () => {
    const { element, leave, identity, navigate } = await setup();
    identity.leave.mockReturnValue(throwError(() => new Error('boom')));

    await leave();

    expect(element.querySelector('.chat__error')?.textContent).toBe(
      ExceptionStatusKeys.InternalServerError,
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
