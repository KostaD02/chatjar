import { ChangeDetectionStrategy, Component, model } from '@angular/core';

import { API_SCOPES, ApiScope } from '@chatjar/infra';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-scope-picker',
  imports: [TranslatePipe],
  templateUrl: './scope-picker.component.html',
  styleUrl: './scope-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScopePickerComponent {
  readonly scopes = model.required<readonly ApiScope[]>();

  readonly options = API_SCOPES.map((scope) => ({
    scope,
    label: `ui.bots.scopes.${scope.replace(':', '_')}`,
  }));

  toggle(scope: ApiScope): void {
    this.scopes.update((scopes) =>
      scopes.includes(scope)
        ? scopes.filter((selected) => selected !== scope)
        : [...scopes, scope],
    );
  }
}
