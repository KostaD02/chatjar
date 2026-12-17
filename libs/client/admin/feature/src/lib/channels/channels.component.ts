import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  catchError,
  EMPTY,
  finalize,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';

import { Channel, CHANNEL_LIMITS } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { ChannelDialogComponent } from './channel-dialog.component';

@Component({
  selector: 'cj-channels',
  imports: [ChannelDialogComponent, TranslatePipe],
  templateUrl: './channels.component.html',
  styleUrls: ['../admin-list.scss', './channels.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelsComponent {
  private readonly adminService = inject(AdminService);

  readonly nameLength = CHANNEL_LIMITS.NAME_LENGTH;
  readonly edited = signal<Channel | null>(null);
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly reload$ = new Subject<void>();
  readonly channels = toSignal(
    this.reload$.pipe(
      startWith(undefined),
      switchMap(() =>
        this.adminService.getChannels().pipe(
          catchError((error: unknown) => {
            this.errorKey.set(extractErrorKey(error));
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  create(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    this.isPending.set(true);
    this.errorKey.set(null);

    this.adminService
      .createChannel({ name: input.value })
      .pipe(
        tap(() => {
          input.value = '';
          this.reload$.next();
        }),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
