import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';

import {
  catchError,
  debounce,
  EMPTY,
  finalize,
  from,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { ACCOUNT_LIMITS, ActorRef, UserSummary } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { LoadMoreComponent } from '../paged-list/load-more.component';
import { PagedList } from '../paged-list/paged-list';

const SEARCH_DELAY_MS = 300;

interface UserResetLink {
  userId: string;
  url: string;
}

@Component({
  selector: 'cj-users',
  imports: [LoadMoreComponent, ModerationDialogComponent, TranslatePipe],
  templateUrl: './users.component.html',
  styleUrl: '../admin-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly adminService = inject(AdminService);
  private readonly locale = inject(I18nService).locale;
  private readonly window = inject(DOCUMENT).defaultView as Window;

  readonly resetLinkHours = ACCOUNT_LIMITS.RESET_LINK_HOURS;
  // * Browsers only allow copying over HTTPS or on localhost
  readonly canCopy = !!this.window.navigator.clipboard;

  readonly search = signal('');
  readonly moderated = signal<ActorRef | null>(null);

  readonly resetLink = signal<UserResetLink | null>(null);
  readonly resetErrorKey = signal<string | null>(null);
  readonly isResetPending = signal(false);
  readonly isCopied = signal(false);

  readonly list = new PagedList<UserSummary>();
  readonly page = toSignal(
    toObservable(this.search).pipe(
      debounce((search) => timer(search ? SEARCH_DELAY_MS : 0)),
      switchMap((search) =>
        this.list.load((before) => this.adminService.getUsers(search, before)),
      ),
    ),
  );

  readonly rows = computed(() =>
    this.page()?.items.map((user) => ({
      ...user,
      joined: formatDate(user.createdAt, this.locale(), {
        dateStyle: 'medium',
      }),
    })),
  );

  moderate({ id, username }: UserSummary): void {
    this.moderated.set({ kind: 'user', id, name: username });
  }

  createResetLink(userId: string): void {
    this.isResetPending.set(true);
    this.isCopied.set(false);
    this.resetLink.set(null);
    this.resetErrorKey.set(null);

    this.adminService
      .createResetLink(userId)
      .pipe(
        tap(({ token }) =>
          this.resetLink.set({
            userId,
            url: `${this.window.location.origin}/reset-password#${token}`,
          }),
        ),
        catchError((error: unknown) => {
          this.resetErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isResetPending.set(false)),
      )
      .subscribe();
  }

  copy(url: string): void {
    from(this.window.navigator.clipboard.writeText(url))
      .pipe(
        tap(() => this.isCopied.set(true)),
        catchError(() => EMPTY),
      )
      .subscribe();
  }
}
