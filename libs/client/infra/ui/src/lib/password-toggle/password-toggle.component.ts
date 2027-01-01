import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-password-toggle',
  imports: [TranslatePipe],
  templateUrl: './password-toggle.component.html',
  styleUrl: './password-toggle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordToggleComponent {
  readonly field = input.required<HTMLInputElement>();

  readonly isVisible = signal(false);

  toggle(): void {
    this.isVisible.update((isVisible) => !isVisible);
    this.field().type = this.isVisible() ? 'text' : 'password';
  }
}
