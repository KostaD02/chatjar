import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ADMIN_NAVIGATION } from '@chatjar/client/header/core';
import { SectionComponent } from '@chatjar/client/header/ui';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-admin',
  imports: [RouterOutlet, SectionComponent, TranslatePipe],
  templateUrl: './admin.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminComponent {
  readonly navigation = ADMIN_NAVIGATION;
}
