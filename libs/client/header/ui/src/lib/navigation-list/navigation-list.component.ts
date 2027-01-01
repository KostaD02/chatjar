import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { ReportCountService } from '@chatjar/client/admin/data-access';
import { NavigationItem } from '@chatjar/client/header/types';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-navigation-list',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './navigation-list.component.html',
  styleUrl: './navigation-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavigationListComponent {
  readonly heading = input('');
  readonly items = input.required<readonly NavigationItem[]>();

  readonly reportCount = inject(ReportCountService).count;
}
