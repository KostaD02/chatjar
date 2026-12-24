import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { of, throwError } from 'rxjs';

import { ActorRef, ExceptionStatusKeys } from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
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

const setup = async (current = GUEST, isAdmin = false) => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  // * jsdom can't open dialogs
  HTMLDialogElement.prototype.showModal = vi.fn();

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
  const adminService = { countReports: vi.fn(() => of(0)) };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AdminService, useValue: adminService },
      { provide: DmService, useValue: dmService },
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

  return {
    fixture,
    element,
    leave,
    adminService,
    identity,
    chat,
    dmService,
    isConnected,
    navigate,
  };
};

describe('ChatComponent', () => {
  afterEach(() => vi.useRealTimers());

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
    const { fixture, element, chat, dmService } = await setup(USER);
    const toggle = async () => {
      element
        .querySelector<HTMLElement>('.chat__header > .kd-btn--ghost')
        ?.click();
      await fixture.whenStable();
    };
    chat.channel.set(DM);
    await fixture.whenStable();

    await toggle();

    expect(dmService.block).toHaveBeenCalledWith(DM.id);

    chat.channel.set({ ...DM, isBlocked: true });
    await fixture.whenStable();

    expect(element.querySelector('cj-message-composer')).toBeNull();

    await toggle();

    expect(dmService.unblock).toHaveBeenCalledWith(DM.id);
  });

  it('hides a DM from the list', async () => {
    const { fixture, element, chat, dmService } = await setup(USER);
    chat.channel.set(DM);
    await fixture.whenStable();

    element
      .querySelectorAll<HTMLElement>('.chat__header > .kd-btn--ghost')[1]
      .click();
    await fixture.whenStable();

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

  it.each([
    [true, 'cj-moderation-dialog'],
    [false, 'cj-report-dialog'],
  ])('opens the right dialog for a message (%s)', async (isAdmin, dialog) => {
    const { fixture, element } = await setup(USER, isAdmin);

    element.querySelector<HTMLElement>('.message__more')?.click();
    await fixture.whenStable();

    expect(element.querySelector('dialog')?.closest(dialog)).not.toBeNull();
  });

  it('keeps an admin up to date about open reports', async () => {
    const { fixture, element, adminService } = await setup(USER, true);
    adminService.countReports.mockReturnValue(of(3));

    vi.advanceTimersByTime(60_000);
    await fixture.whenStable();

    expect(
      element.querySelector('[href="/admin/reports"]')?.textContent,
    ).toContain('(3)');

    TestBed.resetTestingModule();
    const user = await setup(USER);

    expect(user.adminService.countReports).not.toHaveBeenCalled();
  });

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
