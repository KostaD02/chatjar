import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import {
  catchError,
  debounce,
  defer,
  EMPTY,
  expand,
  finalize,
  from,
  Observable,
  retry,
  scan,
  Subject,
  switchMap,
  take,
  tap,
  timer,
} from 'rxjs';

import { ACCOUNT_LIMITS, UserPage } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

const SEARCH_DELAY_MS = 300;

interface UserResetLink {
  userId: string;
  url: string;
}

@Component({
  selector: 'cj-users',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent {
  private readonly adminService = inject(AdminService);
  private readonly locale = inject(I18nService).locale;
  private readonly window = inject(DOCUMENT).defaultView as Window;

  private readonly more$ = new Subject<void>();

  readonly resetLinkHours = ACCOUNT_LIMITS.RESET_LINK_HOURS;
  // * Browsers only allow copying over HTTPS or on localhost
  readonly canCopy = !!this.window.navigator.clipboard;

  readonly search = signal('');
  readonly isLoading = signal(false);
  readonly listErrorKey = signal<string | null>(null);

  readonly resetLink = signal<UserResetLink | null>(null);
  readonly resetErrorKey = signal<string | null>(null);
  readonly isResetPending = signal(false);
  readonly isCopied = signal(false);

  readonly page = toSignal(
    toObservable(this.search).pipe(
      debounce((search) => timer(search ? SEARCH_DELAY_MS : 0)),
      switchMap((search) => this.loadPages(search)),
    ),
  );

  readonly rows = computed(() => {
    const format = new Intl.DateTimeFormat([this.locale(), 'en-GB'], {
      dateStyle: 'medium',
    });

    return this.page()?.users.map((user) => ({
      ...user,
      joined: format.format(new Date(user.createdAt)),
    }));
  });

  loadMore(): void {
    this.more$.next();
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

  private loadPages(search: string): Observable<UserPage> {
    return this.loadPage(search).pipe(
      expand(({ users, hasMore }) =>
        hasMore
          ? this.more$.pipe(
              take(1),
              switchMap(() =>
                this.loadPage(search, users[users.length - 1].id),
              ),
            )
          : EMPTY,
      ),
      scan((all, { users, hasMore }) => ({
        users: [...all.users, ...users],
        hasMore,
      })),
    );
  }

  private loadPage(search: string, before?: string): Observable<UserPage> {
    return defer(() => {
      this.isLoading.set(true);
      this.listErrorKey.set(null);

      return this.adminService
        .getUsers(search, before)
        .pipe(finalize(() => this.isLoading.set(false)));
    }).pipe(
      retry({
        delay: (error: unknown) => {
          this.listErrorKey.set(extractErrorKey(error));
          return this.more$;
        },
      }),
    );
  }
}
