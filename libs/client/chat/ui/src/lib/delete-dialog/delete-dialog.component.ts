import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { ReceivedMessage } from '@chatjar/infra';

import { DialogComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ChatService } from '@chatjar/client/chat/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-delete-dialog',
  imports: [DialogComponent, TranslatePipe],
  templateUrl: './delete-dialog.component.html',
  styleUrl: './delete-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteDialogComponent {
  private readonly chatService = inject(ChatService);

  readonly message = input.required<ReceivedMessage>();

  readonly closed = output<void>();

  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  delete(): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    this.chatService
      .delete(this.message())
      .pipe(
        tap(() => this.closed.emit()),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
