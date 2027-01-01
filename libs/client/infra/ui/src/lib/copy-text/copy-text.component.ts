import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';

import { catchError, EMPTY, tap } from 'rxjs';

import { ClipboardService } from '@chatjar/client/infra/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-copy-text',
  imports: [TranslatePipe],
  templateUrl: './copy-text.component.html',
  styleUrl: './copy-text.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CopyTextComponent {
  private readonly clipboard = inject(ClipboardService);

  readonly text = input.required<string>();

  readonly canCopy = this.clipboard.isAvailable;
  readonly copiedText = signal<string | null>(null);

  copy(): void {
    const text = this.text();

    this.clipboard
      .copy(text)
      .pipe(
        tap(() => this.copiedText.set(text)),
        catchError(() => EMPTY),
      )
      .subscribe();
  }
}
