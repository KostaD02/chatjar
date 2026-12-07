import { ChangeDetectionStrategy, Component } from '@angular/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-welcome',
  imports: [TranslatePipe],
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeComponent {}
