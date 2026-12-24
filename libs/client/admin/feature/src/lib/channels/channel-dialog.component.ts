import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, Observable, tap } from 'rxjs';

import { CHANNEL_LIMITS, RoomChannel } from '@chatjar/infra';

import { DialogComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { ChannelMembersComponent } from './channel-members.component';

@Component({
  selector: 'cj-channel-dialog',
  imports: [ChannelMembersComponent, DialogComponent, TranslatePipe],
  templateUrl: './channel-dialog.component.html',
  styleUrl: './channel-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelDialogComponent {
  private readonly adminService = inject(AdminService);

  readonly channel = input.required<RoomChannel>();

  // * Null once the channel is gone
  readonly changed = output<RoomChannel | null>();
  readonly closed = output<void>();

  readonly nameLength = CHANNEL_LIMITS.NAME_LENGTH;
  readonly isPending = signal(false);
  readonly isSaved = signal(false);
  readonly isDeleting = signal(false);
  readonly isRestricted = linkedSignal(() => this.channel().isRestricted);
  readonly errorKey = signal<string | null>(null);

  save(event: Event, name: string): void {
    event.preventDefault();
    this.run(
      this.adminService
        .updateChannel(this.channel().id, {
          name,
          isRestricted: this.isRestricted(),
        })
        .pipe(
          tap((channel) => {
            this.isSaved.set(true);
            this.changed.emit(channel);
          }),
        ),
    );
  }

  delete(): void {
    this.run(
      this.adminService.deleteChannel(this.channel().id).pipe(
        tap(() => {
          this.closed.emit();
          this.changed.emit(null);
        }),
      ),
    );
  }

  private run(request: Observable<unknown>): void {
    this.isPending.set(true);
    this.isSaved.set(false);
    this.errorKey.set(null);

    request
      .pipe(
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
