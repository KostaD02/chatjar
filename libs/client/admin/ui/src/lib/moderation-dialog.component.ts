import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { catchError, EMPTY, finalize, Observable, tap } from 'rxjs';

import { ActorRef, RestrictionType } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

@Component({
  selector: 'cj-moderation-dialog',
  imports: [TranslatePipe],
  templateUrl: './moderation-dialog.component.html',
  styleUrl: './moderation-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModerationDialogComponent {
  private readonly adminService = inject(AdminService);
  private readonly identityService = inject(IdentityService);
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly actor = input.required<ActorRef>();
  readonly messageId = input<string>();

  readonly closed = output<void>();

  readonly durations = [
    { minutes: 10, label: 'ui.admin.duration.ten_minutes' },
    { minutes: 60, label: 'ui.admin.duration.hour' },
    { minutes: 24 * 60, label: 'ui.admin.duration.day' },
    { minutes: 7 * 24 * 60, label: 'ui.admin.duration.week' },
    { minutes: 0, label: 'ui.admin.duration.until_lifted' },
  ];

  readonly isOwn = computed(
    () => this.actor().id === this.identityService.actor()?.id,
  );
  readonly isPending = signal(false);
  readonly isDeleted = signal(false);
  readonly doneKey = signal<string | null>(null);
  readonly errorKey = signal<string | null>(null);

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  deleteMessage(messageId: string): void {
    this.run(
      this.adminService
        .deleteMessage(messageId)
        .pipe(tap(() => this.isDeleted.set(true))),
      'ui.admin.done.delete',
    );
  }

  restrict(type: RestrictionType, minutes: string): void {
    this.run(
      this.adminService.restrict(this.actor().id, {
        type,
        minutes: Number(minutes) || null,
      }),
      `ui.admin.done.${type}`,
    );
  }

  private run(request: Observable<void>, doneKey: string): void {
    this.isPending.set(true);
    this.doneKey.set(null);
    this.errorKey.set(null);

    request
      .pipe(
        tap(() => this.doneKey.set(doneKey)),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
