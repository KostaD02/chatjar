import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { Observable, of, throwError } from 'rxjs';

import { ActorRef, ExceptionStatusKeys } from '@chatjar/infra';

import { LayoutService } from '@chatjar/client/infra/core';
import { MenuComponent } from '@chatjar/client/infra/ui';
import { KeyedError } from '@chatjar/client/infra/util';

import { ChatService, DmService } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { ChatComponent } from './chat.component';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const USER: ActorRef = { kind: 'user', id: '2', name: 'nino' };

const MAIN = { id: 'channel-1', type: 'room', title: 'Main', isMain: true };
const RANDOM = { ...MAIN, id: 'channel-2', title: 'Random', isMain: false };
const DM = { id: 'dm-1', type: 'dm', title: 'giorgi', isBlocked: false };

const MESSAGE = {
  id: 'message-1',
  kind: 'text',
  author: { kind: 'user', id: '3', name: 'giorgi' },
  content: { text: 'hi' },
  createdAt: new Date(2026, 0, 1).toISOString(),
};

const setup = async (current = GUEST, isAdmin = false, isMobile = false) => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal: vi.fn(),
    close: vi.fn(),
  });

  const actor = signal<ActorRef | null>(current);
  const isConnected = signal(true);
  const identity = {
    actor,
    isAdmin: signal(isAdmin),
  };
  const chat = {
    isConnected,
    online: signal(3),
    channels: signal<object[]>([MAIN]),
    channel: signal<object | null>(MAIN),
    open: vi.fn(),
    messages: signal([MESSAGE]),
    outbox: signal([]),
    hasMore: signal(false),
    isLoaded: signal(true),
    isLoadingOlder: signal(false),
    historyErrorKey: signal(null),
    draft: signal(''),
    setDraft: vi.fn(),
    send: vi.fn(),
    image: signal(null),
    attach: vi.fn<() => Observable<unknown>>(() => of(undefined)),
    detach: vi.fn(),
    edit: vi.fn(() => of(undefined)),
    addChannel: vi.fn(),
    removeChannel: vi.fn(),
    dropOldest: vi.fn(),
  };
  const dmService = {
    open: vi.fn(() => of(DM)),
    block: vi.fn(() => of(undefined)),
    unblock: vi.fn(() => of(undefined)),
    hide: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: DmService, useValue: dmService },
      { provide: IdentityService, useValue: identity },
      {
        provide: LayoutService,
        useValue: { isMobileView: signal(isMobile) },
      },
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
  const choose = async (action: string) => {
    fixture.debugElement
      .query(By.directive(MenuComponent))
      .componentInstance.selected.emit(action);
    await fixture.whenStable();
  };

  return {
    fixture,
    element,
    choose,
    actor,
    chat,
    dmService,
    isConnected,
    navigate,
  };
};

describe('ChatComponent', () => {
  it('shows the channel and the connection state', async () => {
    const { fixture, element, isConnected } = await setup();
    const status = () => element.querySelector('[role=status]')?.textContent;

    expect(element.querySelector('h1')?.textContent).toBe('Main');
    expect(status()).toContain('ui.chat.connected');

    isConnected.set(false);
    await fixture.whenStable();

    expect(status()).toContain('ui.chat.connecting');
  });

  it('takes a dropped image from users only', async () => {
    const file = new File([], 'photo.png');
    const drop = (element: HTMLElement) =>
      element.querySelector('.chat__room')?.dispatchEvent(
        Object.assign(new Event('drop', { cancelable: true }), {
          dataTransfer: { types: ['Files'], files: [file] },
        }),
      );
    const guest = await setup();
    drop(guest.element);

    expect(guest.chat.attach).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const { fixture, element, chat } = await setup(USER);
    chat.attach.mockReturnValue(
      throwError(() => new KeyedError(ExceptionStatusKeys.PayloadTooLarge)),
    );
    drop(element);
    await fixture.whenStable();

    expect(chat.attach).toHaveBeenCalledWith(file);
    expect(element.querySelector('.chat__error')?.textContent).toBe(
      ExceptionStatusKeys.PayloadTooLarge,
    );

    fixture.componentInstance.send('without it then');
    await fixture.whenStable();

    expect(element.querySelector('.chat__error')).toBeNull();
  });

  it('shows how many people are online in open channels only', async () => {
    const { fixture, element, chat } = await setup();
    const online = () => element.querySelector('.chat__online');

    expect(online()).not.toBeNull();

    chat.channel.set({ ...MAIN, isRestricted: true });
    await fixture.whenStable();

    expect(online()).toBeNull();

    chat.channel.set(DM);
    await fixture.whenStable();

    expect(online()).toBeNull();
  });

  it('lists the channels once there are several', async () => {
    const { fixture, element, chat } = await setup();

    expect(element.querySelector('cj-channel-list')).toBeNull();

    chat.channels.set([MAIN, RANDOM]);
    await fixture.whenStable();

    expect(element.querySelector('cj-channel-list')).not.toBeNull();
  });

  it('keeps the channels in a drawer on phones', async () => {
    const { fixture, element, chat } = await setup(USER, false, true);
    const open = async () => {
      element.querySelector<HTMLElement>('.chat__open-list')?.click();
      await fixture.whenStable();
    };

    expect(element.querySelector('cj-channel-list')).toBeNull();
    expect(element.querySelector('.chat__unread')).toBeNull();

    chat.channels.set([MAIN, { ...RANDOM, isUnread: true }]);
    await open();

    expect(element.querySelector('.chat__unread')).not.toBeNull();
    expect(element.querySelector('cj-drawer cj-channel-list')).not.toBeNull();

    element.querySelector<HTMLElement>('cj-channel-list button')?.click();
    await fixture.whenStable();

    expect(element.querySelector('cj-drawer')).toBeNull();
    expect(element.querySelector('cj-dm-dialog')).not.toBeNull();
  });

  it('opens a DM with the author of a message', async () => {
    const { fixture, element, chat, dmService } = await setup(USER);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    element.querySelector<HTMLElement>('.message__author--link')?.click();
    await fixture.whenStable();

    expect(dmService.open).toHaveBeenCalledWith({ username: 'giorgi' });
    expect(chat.addChannel).toHaveBeenCalledWith(DM);
    expect(navigate).toHaveBeenCalledWith(['/chat', DM.id]);
  });

  it('lets only users start DMs', async () => {
    const { fixture, element } = await setup(USER);
    const getButton = () =>
      element.querySelector<HTMLElement>('cj-channel-list button');

    getButton()?.click();
    await fixture.whenStable();

    expect(element.querySelector('cj-dm-dialog')).not.toBeNull();

    TestBed.resetTestingModule();
    const guest = await setup();
    guest.chat.channels.set([MAIN, RANDOM]);
    await guest.fixture.whenStable();

    expect(guest.element.querySelector('cj-channel-list button')).toBeNull();
    expect(guest.element.querySelector('.message__author--link')).toBeNull();
  });

  it('blocks and unblocks the other person in a DM', async () => {
    const { fixture, element, chat, dmService, choose } = await setup(USER);
    chat.channel.set(DM);
    await fixture.whenStable();

    await choose('block');

    expect(dmService.block).toHaveBeenCalledWith(DM.id);

    chat.channel.set({ ...DM, isBlocked: true });
    await fixture.whenStable();

    expect(element.querySelector('cj-message-composer')).toBeNull();

    await choose('unblock');

    expect(dmService.unblock).toHaveBeenCalledWith(DM.id);
  });

  it('hides a DM from the list', async () => {
    const { fixture, chat, dmService, choose } = await setup(USER);
    chat.channel.set(DM);
    await fixture.whenStable();

    await choose('hide');

    expect(dmService.hide).toHaveBeenCalledWith(DM.id);
    expect(chat.removeChannel).toHaveBeenCalledWith(DM.id);
  });

  it('opens the channel from the address', async () => {
    const { fixture, chat } = await setup();

    expect(chat.open).toHaveBeenLastCalledWith(undefined);

    fixture.componentRef.setInput('channelId', RANDOM.id);
    await fixture.whenStable();

    expect(chat.open).toHaveBeenLastCalledWith(RANDOM.id);
  });

  it('goes back to the main channel when the open one is gone', async () => {
    const { fixture, chat, navigate } = await setup();

    chat.channel.set(null);
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith('/chat', { replaceUrl: true });
  });

  it('sends what was typed', async () => {
    const { fixture, chat } = await setup();

    fixture.componentInstance.send('hello');

    expect(chat.send).toHaveBeenCalledWith('hello');
  });

  describe('editing', () => {
    const OWN = { ...MESSAGE, author: USER };
    const start = async () => {
      const page = await setup(USER);
      page.chat.draft.set('draft');
      page.chat.messages.set([OWN]);
      await page.fixture.whenStable();
      await page.choose('edit');

      return { ...page, component: page.fixture.componentInstance };
    };

    it('puts the message in the composer and keeps the draft', async () => {
      const { component, chat } = await start();

      expect(component.text()).toBe('hi');

      component.setText('hello');

      expect(component.text()).toBe('hello');
      expect(chat.setDraft).not.toHaveBeenCalled();

      component.stopEditing();

      expect(component.text()).toBe('draft');
    });

    it('saves the change instead of sending a message', async () => {
      const { component, chat } = await start();

      component.send('hello');

      expect(chat.edit).toHaveBeenCalledWith(OWN, 'hello');
      expect(chat.send).not.toHaveBeenCalled();
      expect(component.editedMessage()).toBeUndefined();
    });

    it('keeps the text when it could not be saved', async () => {
      const { component, chat } = await start();
      chat.edit.mockReturnValue(throwError(() => new Error('boom')));
      component.setText('hello');

      component.send('hello');

      expect(component.text()).toBe('hello');
      expect(component.errorKey()).toBe(
        ExceptionStatusKeys.InternalServerError,
      );
    });

    it('ends when the message is deleted or the channel changes', async () => {
      const { fixture, component, chat } = await start();

      chat.messages.set([]);

      expect(component.text()).toBe('draft');

      chat.messages.set([OWN]);
      fixture.componentRef.setInput('channelId', RANDOM.id);
      await fixture.whenStable();

      expect(component.editedMessage()).toBeUndefined();
    });
  });

  it('asks before an own message is deleted', async () => {
    const { fixture, element, chat, choose } = await setup(USER);
    chat.messages.set([{ ...MESSAGE, author: USER }]);
    await fixture.whenStable();

    await choose('delete');

    expect(element.querySelector('cj-delete-dialog')).not.toBeNull();
  });

  it('goes to the welcome page once the session is over', async () => {
    const { fixture, actor, navigate } = await setup();

    expect(navigate).not.toHaveBeenCalled();

    actor.set(null);
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows why an action failed', async () => {
    const { fixture, element, dmService } = await setup(USER);
    dmService.open.mockReturnValue(throwError(() => new Error('boom')));

    element.querySelector<HTMLElement>('.message__author--link')?.click();
    await fixture.whenStable();

    expect(element.querySelector('.chat__error')?.textContent).toBe(
      ExceptionStatusKeys.InternalServerError,
    );
  });

  it.each([
    [true, 'moderate', 'cj-moderation-dialog'],
    [false, 'report', 'cj-report-dialog'],
  ])('opens the right dialog (%s, %s)', async (isAdmin, action, dialog) => {
    const { element, choose } = await setup(USER, isAdmin);

    await choose(action);

    expect(element.querySelector('dialog')?.closest(dialog)).not.toBeNull();
  });
});
