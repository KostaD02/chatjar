import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { Observable, of, throwError } from 'rxjs';

import {
  ActorRef,
  ChannelExceptionKeys,
  Page,
  UserSummary,
} from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { ChannelMembersComponent } from './channel-members.component';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const USERS = [
  { id: 'user-1', username: 'nino', role: 'user' },
  { id: 'user-2', username: 'nika', role: 'user' },
  { id: 'admin-1', username: 'nick', role: 'admin' },
] as UserSummary[];

const setup = async () => {
  const adminService = {
    getMembers: vi.fn((): Observable<ActorRef[]> => of([NINO])),
    addMember: vi.fn((): Observable<void> => of(undefined)),
    removeMember: vi.fn((): Observable<void> => of(undefined)),
    getUsers: vi.fn(
      (): Observable<Page<UserSummary>> => of({ items: USERS, hasMore: false }),
    ),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: AdminService, useValue: adminService },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ChannelMembersComponent);
  fixture.componentRef.setInput('channelId', 'channel-1');
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((node) =>
      node.textContent?.trim(),
    );
  const click = async (text: string) => {
    [...element.querySelectorAll('button')]
      .find(({ textContent }) => textContent?.trim() === text)
      ?.click();
    await fixture.whenStable();
  };
  const search = async (value: string) => {
    const input = element.querySelector('input') as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(() =>
      expect(adminService.getUsers).toHaveBeenCalledWith(value),
    );
    await fixture.whenStable();
  };

  return { texts, click, search, adminService };
};

describe('ChannelMembersComponent', () => {
  it('offers people who are not members yet', async () => {
    const { texts, search } = await setup();

    expect(texts('.channel-members__name')).toEqual(['nino']);

    await search('ni');

    expect(texts('.channel-members__name')).toEqual(['nino', 'nika']);
  });

  it('adds someone and loads the members again', async () => {
    const { click, search, adminService } = await setup();

    await search('ni');
    await click('ui.admin.channels.add');

    expect(adminService.addMember).toHaveBeenCalledWith('channel-1', 'user-2');
    expect(adminService.getMembers).toHaveBeenCalledTimes(2);
  });

  it('removes someone', async () => {
    const { texts, click, adminService } = await setup();
    adminService.getMembers.mockReturnValue(of([]));

    await click('ui.admin.channels.remove');

    expect(adminService.removeMember).toHaveBeenCalledWith(
      'channel-1',
      'user-1',
    );
    expect(texts('.channel-members__note')).toEqual([
      'ui.admin.channels.no_members',
    ]);
  });

  it('shows why someone was refused', async () => {
    const { texts, click, adminService } = await setup();
    adminService.removeMember.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { errorKeys: [ChannelExceptionKeys.NotFound] },
          }),
      ),
    );

    await click('ui.admin.channels.remove');

    expect(texts('[role=alert]')).toEqual([ChannelExceptionKeys.NotFound]);
  });
});
