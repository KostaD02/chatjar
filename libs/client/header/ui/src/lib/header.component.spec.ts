import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { of, throwError } from 'rxjs';

import { ActorRef, ExceptionStatusKeys } from '@chatjar/infra';

import { LayoutService, ThemeService } from '@chatjar/client/infra/core';
import { Theme, ThemeEnum } from '@chatjar/client/infra/types';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { HeaderComponent } from './header.component';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const USER: ActorRef = { kind: 'user', id: '2', name: 'nino' };

interface Options {
  actor?: ActorRef | null;
  isAdmin?: boolean;
  isMobile?: boolean;
}

const setup = async ({
  actor = null,
  isAdmin = false,
  isMobile = false,
}: Options = {}) => {
  // * jsdom can't open dialogs
  Object.assign(HTMLDialogElement.prototype, {
    showModal: vi.fn(),
    close: vi.fn(),
  });

  const theme = signal<Theme>(ThemeEnum.Dark);
  const themeService = {
    theme,
    toggle: vi.fn(() => theme.set(ThemeEnum.Light)),
  };
  const identity = {
    actor: signal(actor),
    isAdmin: signal(isAdmin),
    leave: vi.fn(() => of(undefined)),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ThemeService, useValue: themeService },
      { provide: IdentityService, useValue: identity },
      {
        provide: LayoutService,
        useValue: { isMobileView: signal(isMobile) },
      },
      { provide: ReportCountService, useValue: { count: signal(3) } },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(HeaderComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const click = async (selector: string) => {
    element.querySelector<HTMLElement>(selector)?.click();
    await fixture.whenStable();
  };
  const links = (selector = '') =>
    [...element.querySelectorAll(`${selector} a[href]`)].map((link) =>
      link.getAttribute('href'),
    );

  return { element, click, links, identity, navigate, themeService };
};

describe('HeaderComponent', () => {
  it('toggles the theme and relabels the button', async () => {
    const { element, click, themeService } = await setup();
    const label = () =>
      element.querySelector('.header__theme')?.getAttribute('aria-label');

    expect(label()).toBe('ui.header.theme_light');

    await click('.header__theme');

    expect(themeService.toggle).toHaveBeenCalledTimes(1);
    expect(label()).toBe('ui.header.theme_dark');
  });

  it.each([
    [null, false, []],
    [GUEST, false, ['/chat', '/sign-in']],
    [USER, false, ['/chat', '/account']],
    [USER, true, ['/chat', '/admin', '/account']],
  ])('links to what this person can open (%#)', async (actor, isAdmin, to) => {
    const { element, links } = await setup({ actor, isAdmin });

    expect(links('.header__links')).toEqual(to);
    expect(!!element.querySelector('.header__button--leave')).toBe(!!actor);
  });

  it('shows an admin how many reports are open', async () => {
    const { element } = await setup({ actor: USER, isAdmin: true });

    expect(
      element.querySelector('[href="/admin"] .kd-chip')?.textContent?.trim(),
    ).toBe('3');
  });

  it('moves the links into a menu on phones', async () => {
    const { element, click, links } = await setup({
      actor: USER,
      isAdmin: true,
      isMobile: true,
    });

    expect(element.querySelector('.header__links')).toBeNull();

    await click('.header__burger');

    expect(element.querySelector('dialog h2')?.textContent).toBe('nino');
    expect(links('dialog')).toEqual([
      '/chat',
      '/account',
      '/account/bots',
      '/account/webhooks',
      '/admin',
      '/admin/channels',
      '/admin/reports',
      '/admin/restrictions',
    ]);
  });

  it('signs a user out at once', async () => {
    const { click, identity, navigate } = await setup({ actor: USER });

    await click('.header__button--leave');

    expect(identity.leave).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('asks a guest before the nickname is gone', async () => {
    const { element, click, identity, navigate } = await setup({
      actor: GUEST,
    });

    await click('.header__button--leave');

    expect(identity.leave).not.toHaveBeenCalled();

    await click('dialog .kd-btn--danger');

    expect(identity.leave).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(element.querySelector('dialog')).toBeNull();
  });

  it('stays and shows the error when leaving fails', async () => {
    const { element, click, identity, navigate } = await setup({ actor: USER });
    identity.leave.mockReturnValue(throwError(() => new Error('boom')));

    await click('.header__button--leave');

    expect(element.querySelector('[role=alert]')?.textContent?.trim()).toBe(
      ExceptionStatusKeys.InternalServerError,
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});
