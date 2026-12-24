import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { Observable, of, throwError } from 'rxjs';

import { ActorRef, ChannelExceptionKeys, RoomChannel } from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { ChannelsComponent } from './channels.component';

const MAIN = {
  id: 'channel-1',
  name: 'Main',
  isMain: true,
  isRestricted: false,
} as RoomChannel;
const RANDOM = {
  id: 'channel-2',
  name: 'Random',
  isMain: false,
  isRestricted: false,
} as RoomChannel;

const setup = async () => {
  // * jsdom can't open dialogs
  HTMLDialogElement.prototype.showModal = vi.fn();
  const adminService = {
    getRooms: vi.fn(() => of([MAIN, RANDOM])),
    createChannel: vi.fn((): Observable<RoomChannel> => of(RANDOM)),
    updateChannel: vi.fn((): Observable<RoomChannel> => of(RANDOM)),
    deleteChannel: vi.fn(() => of(undefined)),
    getMembers: vi.fn((): Observable<ActorRef[]> => of([])),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: AdminService, useValue: adminService },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ChannelsComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((node) =>
      node.textContent?.trim(),
    );
  const click = async (text: string, last = false) => {
    const buttons = [...element.querySelectorAll('button')].filter(
      ({ textContent }) => textContent?.trim() === text,
    );
    buttons[last ? buttons.length - 1 : 0].click();
    await fixture.whenStable();
  };
  const type = (selector: string, value: string) => {
    const input = element.querySelector(selector) as HTMLInputElement;
    input.value = value;

    return input;
  };

  return { fixture, element, texts, click, type, adminService };
};

const refuse = () =>
  throwError(
    () =>
      new HttpErrorResponse({
        status: 409,
        error: { errorKeys: [ChannelExceptionKeys.NameTaken] },
      }),
  );

describe('ChannelsComponent', () => {
  it('creates a channel and loads the list again', async () => {
    const { texts, click, type, adminService } = await setup();

    expect(texts('.admin-list__name')).toEqual(['Main', 'Random']);

    const input = type('form input', 'Games');
    await click('ui.admin.channels.create');

    expect(adminService.createChannel).toHaveBeenCalledWith({
      name: 'Games',
      isRestricted: false,
    });
    expect(adminService.getRooms).toHaveBeenCalledTimes(2);
    expect(input.value).toBe('');
  });

  it('asks for members right after creating a restricted channel', async () => {
    const { element, click, type, adminService } = await setup();
    adminService.createChannel.mockReturnValue(
      of({ ...RANDOM, isRestricted: true }),
    );

    type('form input', 'Team');
    element.querySelector<HTMLInputElement>('.kd-toggle__input')?.click();
    await click('ui.admin.channels.create');

    expect(adminService.createChannel).toHaveBeenCalledWith({
      name: 'Team',
      isRestricted: true,
    });
    expect(adminService.getMembers).toHaveBeenCalledWith('channel-2');
    expect(element.querySelector('dialog cj-channel-members')).not.toBeNull();
  });

  it('keeps the name when it is refused', async () => {
    const { texts, click, type, adminService } = await setup();
    adminService.createChannel.mockReturnValue(refuse());

    const input = type('form input', 'Main');
    await click('ui.admin.channels.create');

    expect(texts('[role=alert]')).toEqual([ChannelExceptionKeys.NameTaken]);
    expect(input.value).toBe('Main');
  });

  it('renames a channel', async () => {
    const { texts, click, type, adminService } = await setup();

    await click('ui.admin.channels.edit', true);
    type('#channel-name', 'Off topic');
    await click('ui.admin.channels.save');

    expect(adminService.updateChannel).toHaveBeenCalledWith('channel-2', {
      name: 'Off topic',
      isRestricted: false,
    });
    expect(texts('dialog [role=status]')).toEqual(['ui.admin.channels.saved']);
    expect(adminService.getRooms).toHaveBeenCalledTimes(2);
  });

  it('warns before changing who can see a channel', async () => {
    const { fixture, element, texts, click, adminService } = await setup();
    const team = { ...RANDOM, isRestricted: true };
    adminService.updateChannel.mockReturnValue(of(team));

    await click('ui.admin.channels.edit', true);
    const toggle = element.querySelector(
      'dialog input[type=checkbox]',
    ) as HTMLInputElement;
    toggle.click();
    await fixture.whenStable();

    expect(texts('.channel-dialog__hint')).toEqual([
      'ui.admin.channels.restrict_hint',
    ]);

    await click('ui.admin.channels.save');

    expect(adminService.updateChannel).toHaveBeenCalledWith('channel-2', {
      name: 'Random',
      isRestricted: true,
    });
    expect(texts('.channel-dialog__hint')).toEqual([]);
    expect(adminService.getMembers).toHaveBeenCalledWith('channel-2');

    toggle.click();
    await fixture.whenStable();

    expect(texts('.channel-dialog__hint')).toEqual([
      'ui.admin.channels.open_hint',
    ]);
  });

  it('asks before deleting a channel', async () => {
    const { element, click, adminService } = await setup();

    await click('ui.admin.channels.edit', true);
    await click('ui.admin.channels.delete');

    expect(adminService.deleteChannel).not.toHaveBeenCalled();

    await click('ui.admin.channels.delete_confirm');

    expect(adminService.deleteChannel).toHaveBeenCalledWith('channel-2');
    expect(element.querySelector('dialog')).toBeNull();
  });

  it('never offers to delete or close the main channel', async () => {
    const { element, texts, click } = await setup();

    await click('ui.admin.channels.edit');

    expect(texts('dialog button')).toEqual([
      'ui.admin.channels.save',
      'ui.dialog.close',
    ]);
    expect(element.querySelector('dialog input[type=checkbox]')).toBeNull();
  });
});
