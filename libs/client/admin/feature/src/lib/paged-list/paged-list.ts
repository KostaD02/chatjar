import { signal } from '@angular/core';

import {
  defer,
  EMPTY,
  expand,
  finalize,
  Observable,
  retry,
  scan,
  Subject,
  switchMap,
  take,
} from 'rxjs';

import { Page } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

type GetPage<T> = (before?: string) => Observable<Page<T>>;

export class PagedList<T extends { id: string }> {
  private readonly more$ = new Subject<void>();

  readonly isLoading = signal(false);
  readonly errorKey = signal<string | null>(null);

  // * Loads the next page, or tries again after an error
  loadMore(): void {
    this.more$.next();
  }

  load(getPage: GetPage<T>): Observable<Page<T>> {
    return this.loadPage(getPage).pipe(
      expand(({ items, hasMore }) =>
        hasMore
          ? this.more$.pipe(
              take(1),
              switchMap(() => this.loadPage(getPage, items[items.length - 1])),
            )
          : EMPTY,
      ),
      scan((all, { items, hasMore }) => ({
        items: [...all.items, ...items],
        hasMore,
      })),
    );
  }

  private loadPage(getPage: GetPage<T>, last?: T): Observable<Page<T>> {
    return defer(() => {
      this.isLoading.set(true);
      this.errorKey.set(null);

      return getPage(last?.id).pipe(finalize(() => this.isLoading.set(false)));
    }).pipe(
      retry({
        delay: (error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return this.more$;
        },
      }),
    );
  }
}
