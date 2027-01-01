import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { tap } from 'rxjs';

import { I18nService } from '@chatjar/client/i18n/data-access';
import {
  Locale,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
} from '@chatjar/client/i18n/types';

import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'cj-language-select',
  imports: [TranslatePipe],
  templateUrl: './language-select.component.html',
  styleUrl: './language-select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSelectComponent {
  private readonly i18n = inject(I18nService);

  readonly locale = this.i18n.locale;
  readonly locales = SUPPORTED_LOCALES;
  readonly labels = LOCALE_LABELS;

  select(element: HTMLSelectElement): void {
    this.i18n
      .setLocale(element.value as Locale)
      .pipe(tap(() => (element.value = this.locale())))
      .subscribe();
  }
}
