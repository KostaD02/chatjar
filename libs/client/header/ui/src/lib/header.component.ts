import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ThemeService } from '@chatjar/client/infra/core';
import { ThemeEnum } from '@chatjar/client/infra/types';

import { SUPPORTED_LOCALES } from '@chatjar/client/i18n/types';
import {
  LanguageSelectComponent,
  TranslatePipe,
} from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-header',
  imports: [LanguageSelectComponent, RouterLink, TranslatePipe],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly themeService = inject(ThemeService);

  readonly hasLanguageChoice = SUPPORTED_LOCALES.length > 1;
  readonly isDark = computed(
    () => this.themeService.theme() === ThemeEnum.Dark,
  );

  toggleTheme(): void {
    this.themeService.toggle();
  }
}
