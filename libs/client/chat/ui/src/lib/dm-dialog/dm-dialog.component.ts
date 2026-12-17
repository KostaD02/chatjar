import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { DmChannel } from '@chatjar/infra';

import { DialogComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { DmService } from '@chatjar/client/chat/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-dm-dialog',
  imports: [DialogComponent, TranslatePipe],
  templateUrl: './dm-dialog.component.html',
  styleUrl: './dm-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DmDialogComponent {
  private readonly dmService = inject(DmService);

  readonly opened = output<DmChannel>();
  readonly closed = output<void>();

  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  open(event: Event, username: string): void {
    event.preventDefault();
    this.isPending.set(true);
    this.errorKey.set(null);

    this.dmService
      .open({ username })
      .pipe(
        tap((channel) => this.opened.emit(channel)),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
