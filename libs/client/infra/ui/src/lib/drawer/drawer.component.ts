import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-drawer',
  imports: [TranslatePipe],
  templateUrl: './drawer.component.html',
  styleUrl: './drawer.component.scss',
  host: { '(click)': 'onClick($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrawerComponent {
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly heading = input.required<string>();
  readonly side = input<'start' | 'end'>('start');

  readonly closed = output<void>();

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  // * A click on the backdrop lands on the dialog itself
  onClick({ target }: Event): void {
    const dialog = this.dialog().nativeElement;

    if (target === dialog || (target as Element).closest('a')) {
      dialog.close();
    }
  }
}
