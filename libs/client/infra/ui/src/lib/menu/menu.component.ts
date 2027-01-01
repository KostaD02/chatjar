import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';

import { MenuItem } from '@chatjar/client/infra/types';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

let count = 0;

@Component({
  selector: 'cj-menu',
  imports: [TranslatePipe],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuComponent<T extends string> {
  readonly label = input.required<string>();
  readonly items = input.required<readonly MenuItem<T>[]>();
  readonly isDisabled = input(false);

  readonly selected = output<T>();

  readonly id = `cj-menu-${count++}`;
  // * A chat has a menu per message, so the items are added once it opens
  readonly isOpen = signal(false);
}
