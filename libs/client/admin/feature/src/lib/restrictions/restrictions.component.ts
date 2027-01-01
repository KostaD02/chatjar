import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { Restriction } from '@chatjar/infra';

import { ActorChipComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { LoadMoreComponent } from '../paged-list/load-more.component';
import { PagedList } from '../paged-list/paged-list';

@Component({
  selector: 'cj-restrictions',
  imports: [ActorChipComponent, LoadMoreComponent, TranslatePipe],
  templateUrl: './restrictions.component.html',
  styleUrl: '../admin-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RestrictionsComponent {
  private readonly adminService = inject(AdminService);
  private readonly locale = inject(I18nService).locale;

  private readonly liftedIds = signal<string[]>([]);

  readonly isLifting = signal(false);
  readonly liftErrorKey = signal<string | null>(null);

  readonly list = new PagedList<Restriction>();
  readonly page = toSignal(
    this.list.load((before) => this.adminService.getRestrictions(before)),
  );

  readonly rows = computed(() =>
    this.page()
      ?.items.filter(({ id }) => !this.liftedIds().includes(id))
      .map((restriction) => ({
        ...restriction,
        until:
          restriction.expiresAt &&
          formatDate(restriction.expiresAt, this.locale(), {
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
      })),
  );

  lift({ id, actor }: Restriction): void {
    this.isLifting.set(true);
    this.liftErrorKey.set(null);

    this.adminService
      .lift(actor.id)
      .pipe(
        tap(() => this.liftedIds.update((ids) => [...ids, id])),
        catchError((error: unknown) => {
          this.liftErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isLifting.set(false)),
      )
      .subscribe();
  }
}
