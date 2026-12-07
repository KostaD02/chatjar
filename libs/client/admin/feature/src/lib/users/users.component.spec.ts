import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Observable, of, throwError } from 'rxjs';

import { ExceptionStatusKeys, UserPage, UserSummary } from '@chatjar/infra';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { UsersComponent } from './users.component';

const buildUser = (
  username: string,
  role: UserSummary['role'] = 'user',
): UserSummary => ({
  id: `id-${username}`,
  username,
  role,
  createdAt: '2026-01-01T12:00:00.000Z',
});

const FORBIDDEN = new HttpErrorResponse({
  status: 403,
  error: { errorKeys: [ExceptionStatusKeys.Forbidden] },
});

const setup = async (...pages: Observable<UserPage>[]) => {
  const getUsers = vi.fn<AdminService['getUsers']>();
  pages.forEach((page) => getUsers.mockReturnValueOnce(page));
  const createResetLink = vi.fn<AdminService['createResetLink']>(() =>
    of({ token: 'token' }),
  );

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AdminService, useValue: { getUsers, createResetLink } },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(UsersComponent);
  const element: HTMLElement = fixture.nativeElement;
  const click = async (selector: string) => {
    element.querySelector<HTMLElement>(selector)?.click();
    await fixture.whenStable();
  };
  const names = () =>
    [...element.querySelectorAll('.users__name')].map(
      ({ textContent }) => textContent,
    );

  await vi.waitFor(() => expect(getUsers).toHaveBeenCalled());
  await fixture.whenStable();

  return { fixture, element, click, names, getUsers, createResetLink };
};

describe('UsersComponent', () => {
  it('adds the next page below the first', async () => {
    const { element, click, names, getUsers } = await setup(
      of({ users: [buildUser('nino')], hasMore: true }),
      of({ users: [buildUser('kosta', 'admin')], hasMore: false }),
    );

    expect(names()).toEqual(['nino']);

    await click('.users__more');

    expect(getUsers).toHaveBeenLastCalledWith('', 'id-nino');
    expect(names()).toEqual(['nino', 'kosta']);
    expect(element.querySelector('.users__more')).toBeNull();
  });

  it('starts over for a new search', async () => {
    const { fixture, element, names, getUsers } = await setup(
      of({ users: [buildUser('nino')], hasMore: true }),
      of({ users: [], hasMore: false }),
    );
    const input = element.querySelector('input') as HTMLInputElement;

    input.value = 'zaza';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(getUsers).toHaveBeenCalledTimes(2));
    await fixture.whenStable();

    expect(getUsers).toHaveBeenLastCalledWith('zaza', undefined);
    expect(names()).toEqual([]);
    expect(element.textContent).toContain('ui.admin.no_users');
  });

  it('shows a failed page and tries it again', async () => {
    const { element, click, names } = await setup(
      throwError(() => FORBIDDEN),
      throwError(() => FORBIDDEN),
      of({ users: [buildUser('nino')], hasMore: false }),
    );
    const error = () => element.querySelector('[role=alert]')?.textContent;

    expect(error()).toBe(ExceptionStatusKeys.Forbidden);

    await click('.users__more');

    expect(error()).toBe(ExceptionStatusKeys.Forbidden);

    await click('.users__more');

    expect(names()).toEqual(['nino']);
    expect(error()).toBeUndefined();
  });

  it('shows a reset link for a user, but never for an admin', async () => {
    const { element, click, createResetLink } = await setup(
      of({
        users: [buildUser('kosta', 'admin'), buildUser('nino')],
        hasMore: false,
      }),
    );

    expect(element.querySelectorAll('.users__row button')).toHaveLength(1);

    await click('.users__row button');

    expect(createResetLink).toHaveBeenCalledWith('id-nino');
    expect(element.querySelector('.users__link')?.textContent).toBe(
      `${location.origin}/reset-password#token`,
    );
  });

  it('shows why a reset link could not be made', async () => {
    const { element, click, createResetLink } = await setup(
      of({ users: [buildUser('nino')], hasMore: false }),
    );
    createResetLink.mockReturnValue(throwError(() => FORBIDDEN));

    await click('.users__row button');

    expect(element.querySelector('[role=alert]')?.textContent).toBe(
      ExceptionStatusKeys.Forbidden,
    );
    expect(element.querySelector('.users__link')).toBeNull();
  });
});
