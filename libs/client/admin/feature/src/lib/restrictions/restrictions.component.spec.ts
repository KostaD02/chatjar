import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { ExceptionStatusKeys, Restriction } from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { RestrictionsComponent } from './restrictions.component';

const MUTED: Restriction = {
  id: 'restriction-1',
  type: 'mute',
  actor: { kind: 'user', id: 'user-1', name: 'nino' },
  expiresAt: new Date(2026, 0, 1, 9, 5).toISOString(),
};
const BANNED: Restriction = {
  id: 'restriction-2',
  type: 'ban',
  actor: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  expiresAt: null,
};

const setup = async () => {
  const adminService = {
    getRestrictions: () => of({ items: [MUTED, BANNED], hasMore: false }),
    lift: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: AdminService, useValue: adminService },
      {
        provide: I18nService,
        useValue: {
          locale: signal('en-GB'),
          translate: (key: string, params?: { date: string }) =>
            [key, params?.date].join(' ').trim(),
        },
      },
    ],
  });

  const fixture = TestBed.createComponent(RestrictionsComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((node) =>
      node.textContent?.trim(),
    );
  const lift = async () => {
    element.querySelector('button')?.click();
    await fixture.whenStable();
  };

  return { element, texts, lift, adminService };
};

describe('RestrictionsComponent', () => {
  it('shows who is restricted and until when', async () => {
    const { texts } = await setup();

    expect(texts('.admin-list__name')).toEqual(['nino', 'quiet-otter-4821']);
    expect(texts('.kd-chip')).toEqual([
      'ui.admin.restricted.mute',
      'ui.chat.anonymous',
      'ui.admin.restricted.ban',
    ]);
    expect(texts('.admin-list__note')).toEqual([
      'ui.admin.until 1 Jan 2026, 09:05',
      'ui.admin.duration.until_lifted',
    ]);
  });

  it('removes a lifted restriction from the list', async () => {
    const { texts, lift, adminService } = await setup();

    await lift();

    expect(adminService.lift).toHaveBeenCalledWith('user-1');
    expect(texts('.admin-list__name')).toEqual(['quiet-otter-4821']);
  });

  it('keeps it and shows the error when lifting fails', async () => {
    const { texts, lift, adminService } = await setup();
    adminService.lift.mockReturnValue(throwError(() => new Error('boom')));

    await lift();

    expect(texts('[role=alert]')).toEqual([
      ExceptionStatusKeys.InternalServerError,
    ]);
    expect(texts('.admin-list__name')).toHaveLength(2);
  });
});
