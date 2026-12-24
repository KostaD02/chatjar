import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ThemeService } from '@chatjar/client/infra/core';
import { Theme, ThemeEnum } from '@chatjar/client/infra/types';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { HeaderComponent } from './header.component';

const setup = async () => {
  const theme = signal<Theme>(ThemeEnum.Dark);
  const themeService = {
    theme,
    toggle: vi.fn(() => theme.set(ThemeEnum.Light)),
  };

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ThemeService, useValue: themeService },
      {
        provide: I18nService,
        useValue: { locale: signal('en'), translate: (key: string) => key },
      },
    ],
  });

  const fixture = TestBed.createComponent(HeaderComponent);
  await fixture.whenStable();

  const button: HTMLButtonElement =
    fixture.nativeElement.querySelector('.header__theme');

  return { fixture, button, themeService };
};

describe('HeaderComponent', () => {
  it('toggles the theme and relabels the button', async () => {
    const { fixture, button, themeService } = await setup();

    expect(button.getAttribute('aria-label')).toBe('ui.header.theme_light');

    button.click();
    await fixture.whenStable();

    expect(themeService.toggle).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-label')).toBe('ui.header.theme_dark');
  });

  it('hides the language choice while there is only English', async () => {
    const { fixture } = await setup();

    expect(
      fixture.nativeElement.querySelector('cj-language-select'),
    ).toBeNull();
  });
});
