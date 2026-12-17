import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  inject,
  input,
  signal,
} from '@angular/core';

import { catchError, EMPTY, from, tap } from 'rxjs';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-copy-text',
  imports: [TranslatePipe],
  templateUrl: './copy-text.component.html',
  styleUrl: './copy-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CopyTextComponent {
  private readonly window = inject(DOCUMENT).defaultView as Window;

  readonly text = input.required<string>();

  // * Browsers only allow copying over HTTPS or on localhost
  readonly canCopy = !!this.window.navigator.clipboard;
  readonly copiedText = signal<string | null>(null);

  copy(): void {
    const text = this.text();

    from(this.window.navigator.clipboard.writeText(text))
      .pipe(
        tap(() => this.copiedText.set(text)),
        catchError(() => EMPTY),
      )
      .subscribe();
  }
}
