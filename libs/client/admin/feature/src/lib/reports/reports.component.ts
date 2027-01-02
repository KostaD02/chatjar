import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { ActorRef, ReceivedMessage, Report } from '@chatjar/infra';

import { ActorChipComponent, ImageComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import {
  AdminService,
  ReportCountService,
} from '@chatjar/client/admin/data-access';
import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { MarkdownComponent } from '@chatjar/client/markdown/ui';

import { LoadMoreComponent } from '../paged-list/load-more.component';
import { PagedList } from '../paged-list/paged-list';

interface ModerationTarget {
  actor: ActorRef;
  messageId?: string;
}

@Component({
  selector: 'cj-reports',
  imports: [
    ActorChipComponent,
    ImageComponent,
    LoadMoreComponent,
    MarkdownComponent,
    ModerationDialogComponent,
    TranslatePipe,
  ],
  templateUrl: './reports.component.html',
  styleUrl: '../admin-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsComponent {
  private readonly adminService = inject(AdminService);
  private readonly locale = inject(I18nService).locale;
  private readonly reportCount = inject(ReportCountService);

  private readonly resolvedIds = signal<string[]>([]);

  readonly moderated = signal<ModerationTarget | null>(null);
  readonly isResolving = signal(false);
  readonly resolveErrorKey = signal<string | null>(null);

  readonly list = new PagedList<Report<ReceivedMessage>>();
  readonly page = toSignal(
    this.list.load((before) => this.adminService.getReports(before)),
  );

  readonly rows = computed(() =>
    this.page()
      ?.items.filter(({ id }) => !this.resolvedIds().includes(id))
      .map((report) => ({
        ...report,
        sent: formatDate(report.message.createdAt, this.locale(), {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      })),
  );

  resolve(id: string): void {
    this.isResolving.set(true);
    this.resolveErrorKey.set(null);

    this.adminService
      .resolveReport(id)
      .pipe(
        tap(() => {
          this.resolvedIds.update((ids) => [...ids, id]);
          this.reportCount.refresh();
        }),
        catchError((error: unknown) => {
          this.resolveErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isResolving.set(false)),
      )
      .subscribe();
  }
}
