import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';

import {
  catchError,
  debounce,
  EMPTY,
  finalize,
  map,
  Observable,
  of,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { UserSummary } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'cj-channel-members',
  imports: [TranslatePipe],
  templateUrl: './channel-members.component.html',
  styleUrl: './channel-members.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelMembersComponent {
  private readonly adminService = inject(AdminService);

  readonly channelId = input.required<string>();

  readonly search = signal('');
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly members = rxResource({
    params: () => this.channelId(),
    stream: ({ params }) => this.adminService.getMembers(params),
    defaultValue: [],
  });
  readonly loadErrorKey = computed(() => {
    const error = this.members.error();

    return error ? extractErrorKey(error) : null;
  });

  private readonly found = toSignal(
    toObservable(this.search).pipe(
      debounce((search) => timer(search ? SEARCH_DELAY_MS : 0)),
      switchMap((search) => (search ? this.findUsers(search) : of(null))),
    ),
  );
  readonly candidates = computed(() => {
    const members = this.members.hasValue() ? this.members.value() : [];

    return this.found()?.filter(
      (user) =>
        user.role === 'user' && !members.some(({ id }) => id === user.id),
    );
  });

  add(userId: string): void {
    this.run(this.adminService.addMember(this.channelId(), userId));
  }

  remove(userId: string): void {
    this.run(this.adminService.removeMember(this.channelId(), userId));
  }

  private run(request: Observable<void>): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    request
      .pipe(
        tap(() => this.members.reload()),
        catchError((error: unknown) => this.showError(error)),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }

  private findUsers(search: string): Observable<UserSummary[]> {
    return this.adminService.getUsers(search).pipe(
      map(({ items }) => items),
      catchError((error: unknown) => this.showError(error)),
    );
  }

  private showError(error: unknown): Observable<never> {
    this.errorKey.set(extractErrorKey(error));

    return EMPTY;
  }
}
