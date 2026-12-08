import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { ActorRef, ModerationExceptionKeys } from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { ModerationDialogComponent } from './moderation-dialog.component';

const ADMIN: ActorRef = { kind: 'user', id: 'user-1', name: 'kosta' };
const GUEST: ActorRef = { kind: 'guest', id: 'guest-1', name: 'quiet-otter' };

const setup = async (actor = GUEST) => {
  // * jsdom can't open dialogs
  const showModal = vi.fn();
  HTMLDialogElement.prototype.showModal = showModal;
  const adminService = {
    restrict: vi.fn(() => of(undefined)),
    deleteMessage: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: AdminService, useValue: adminService },
      { provide: IdentityService, useValue: { actor: signal(ADMIN) } },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ModerationDialogComponent);
  fixture.componentRef.setInput('actor', actor);
  fixture.componentRef.setInput('messageId', 'message-1');
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const find = (text: string) =>
    [...element.querySelectorAll('button')].find(
      ({ textContent }) => textContent?.trim() === text,
    );
  const click = async (text: string) => {
    find(text)?.click();
    await fixture.whenStable();
  };
  const read = (role: string) =>
    element.querySelector(`[role=${role}]`)?.textContent?.trim();

  return { element, find, click, read, adminService, showModal };
};

describe('ModerationDialogComponent', () => {
  it('opens by itself', async () => {
    const { showModal } = await setup();

    expect(showModal).toHaveBeenCalledOnce();
  });

  it.each([
    ['ui.admin.mute', '60', { type: 'mute', minutes: 60 }],
    ['ui.admin.ban', '0', { type: 'ban', minutes: null }],
  ])('sends %s for %s minutes', async (text, minutes, draft) => {
    const { element, click, read, adminService } = await setup();
    const select = element.querySelector('select') as HTMLSelectElement;
    select.value = minutes;

    await click(text);

    expect(adminService.restrict).toHaveBeenCalledWith('guest-1', draft);
    expect(read('status')).toBe(`ui.admin.done.${draft.type}`);
  });

  it('deletes the message once and stays open', async () => {
    const { find, click, read, adminService } = await setup();

    await click('ui.admin.delete_message');

    expect(adminService.deleteMessage).toHaveBeenCalledWith('message-1');
    expect(read('status')).toBe('ui.admin.done.delete');
    expect(find('ui.admin.delete_message')?.disabled).toBe(true);
    expect(find('ui.admin.ban')?.disabled).toBe(false);
  });

  it('never offers to restrict yourself', async () => {
    const { find } = await setup(ADMIN);

    expect(find('ui.admin.delete_message')).toBeDefined();
    expect(find('ui.admin.mute')).toBeUndefined();
    expect(find('ui.admin.ban')).toBeUndefined();
  });

  it('shows why it failed', async () => {
    const { click, read, adminService } = await setup();
    adminService.restrict.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { errorKeys: [ModerationExceptionKeys.ActorNotFound] },
          }),
      ),
    );

    await click('ui.admin.ban');

    expect(read('alert')).toBe(ModerationExceptionKeys.ActorNotFound);
    expect(read('status')).toBeUndefined();
  });
});
