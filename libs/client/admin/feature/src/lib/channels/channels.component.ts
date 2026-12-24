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

import { CHANNEL_LIMITS, RoomChannel } from '@chatjar/infra';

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
  readonly edited = signal<RoomChannel | null>(null);
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly reload$ = new Subject<void>();
  readonly channels = toSignal(
    this.reload$.pipe(
      startWith(undefined),
      switchMap(() =>
        this.adminService.getRooms().pipe(
          catchError((error: unknown) => {
            this.errorKey.set(extractErrorKey(error));
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  refresh(channel: RoomChannel | null): void {
    this.reload$.next();

    if (channel) {
      this.edited.set(channel);
    }
  }

  create(
    event: Event,
    name: HTMLInputElement,
    restricted: HTMLInputElement,
  ): void {
    event.preventDefault();
    this.isPending.set(true);
    this.errorKey.set(null);

    this.adminService
      .createChannel({ name: name.value, isRestricted: restricted.checked })
      .pipe(
        tap((channel) => {
          name.value = '';
          restricted.checked = false;
          this.reload$.next();

          // * Nobody can see it until someone is added
          if (channel.isRestricted) {
            this.edited.set(channel);
          }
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
