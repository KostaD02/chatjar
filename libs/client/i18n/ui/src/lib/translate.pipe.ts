import { inject, Pipe, PipeTransform } from '@angular/core';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslationParams } from '@chatjar/client/i18n/types';

// * Impure, so text updates when the locale signal changes
@Pipe({ name: 'translate', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(key: string, params?: TranslationParams): string {
    return this.i18n.translate(key, params);
  }
}
