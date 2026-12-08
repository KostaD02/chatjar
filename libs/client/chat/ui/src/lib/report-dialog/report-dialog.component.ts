import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { ReceivedMessage, REPORT_LIMITS } from '@chatjar/infra';

import { DialogComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ReportService } from '@chatjar/client/chat/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-report-dialog',
  imports: [DialogComponent, TranslatePipe],
  templateUrl: './report-dialog.component.html',
  styleUrl: './report-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportDialogComponent {
  private readonly reportService = inject(ReportService);

  readonly message = input.required<ReceivedMessage>();

  readonly closed = output<void>();

  readonly reasonLength = REPORT_LIMITS.REASON_LENGTH;
  readonly isPending = signal(false);
  readonly isSent = signal(false);
  readonly errorKey = signal<string | null>(null);

  send(reason: string): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    this.reportService
      .report(this.message().id, { reason })
      .pipe(
        tap(() => this.isSent.set(true)),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
