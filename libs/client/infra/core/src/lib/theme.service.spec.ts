import { TestBed } from '@angular/core/testing';

import { StorageKeys, ThemeEnum } from '@chatjar/client/infra/types';

import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  it('defaults to the dark theme', () => {
    expect(TestBed.inject(ThemeService).theme()).toBe(ThemeEnum.Dark);
  });

  it('starts from the theme already applied to the page', () => {
    document.documentElement.dataset['theme'] = ThemeEnum.Light;

    expect(TestBed.inject(ThemeService).theme()).toBe(ThemeEnum.Light);
  });

  it('applies and stores the toggled theme', () => {
    const service = TestBed.inject(ThemeService);

    service.toggle();

    expect(service.theme()).toBe(ThemeEnum.Light);
    expect(document.documentElement.dataset['theme']).toBe(ThemeEnum.Light);
    expect(localStorage.getItem(StorageKeys.Theme)).toBe(ThemeEnum.Light);

    service.toggle();

    expect(service.theme()).toBe(ThemeEnum.Dark);
  });

  it('follows a theme picked in another tab', () => {
    const service = TestBed.inject(ThemeService);
    const pickElsewhere = (theme: string) => {
      localStorage.setItem(StorageKeys.Theme, theme);
      window.dispatchEvent(
        new StorageEvent('storage', { key: StorageKeys.Theme }),
      );
    };

    pickElsewhere(ThemeEnum.Light);

    expect(service.theme()).toBe(ThemeEnum.Light);
    expect(document.documentElement.dataset['theme']).toBe(ThemeEnum.Light);

    pickElsewhere(ThemeEnum.Dark);

    expect(service.theme()).toBe(ThemeEnum.Dark);
  });
});
