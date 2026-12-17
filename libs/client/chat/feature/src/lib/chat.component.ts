import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { catchError, EMPTY, finalize, switchMap, timer } from 'rxjs';

import { ReceivedMessage } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { ChatService } from '@chatjar/client/chat/data-access';
import {
  ChannelListComponent,
  MessageComposerComponent,
  MessageListComponent,
  ReportDialogComponent,
} from '@chatjar/client/chat/ui';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

const REPORT_CHECK_MS = 60_000;

@Component({
  selector: 'cj-chat',
  imports: [
    ChannelListComponent,
    MessageComposerComponent,
    MessageListComponent,
    ModerationDialogComponent,
    ReportDialogComponent,
    RouterLink,
    TranslatePipe,
  ],
  providers: [ChatService],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComponent {
  private readonly adminService = inject(AdminService);
  private readonly identityService = inject(IdentityService);
  private readonly router = inject(Router);

  readonly channelId = input<string>();

  readonly chat = inject(ChatService);
  readonly hasList = computed(() => this.chat.channels().length > 1);
  readonly actor = this.identityService.actor;
  readonly isAdmin = this.identityService.isAdmin;
  readonly isLeaving = signal(false);
  readonly leaveErrorKey = signal<string | null>(null);
  readonly selectedMessage = signal<ReceivedMessage | null>(null);
  readonly messageList = viewChild.required(MessageListComponent);

  readonly reportCount = toSignal(
    toObservable(this.isAdmin).pipe(
      switchMap((isAdmin) => (isAdmin ? timer(0, REPORT_CHECK_MS) : EMPTY)),
      switchMap(() =>
        this.adminService.countReports().pipe(catchError(() => EMPTY)),
      ),
    ),
    { initialValue: 0 },
  );

  constructor() {
    // * The server can also end the session, for example after leaving in another tab
    effect(() => {
      if (!this.actor()) {
        this.router.navigateByUrl('/');
      }
    });

    effect(() => {
      const channelId = this.channelId();

      untracked(() => {
        this.selectedMessage.set(null);
        this.chat.open(channelId);
      });
    });

    // * The open channel can be deleted, or the link can be wrong
    effect(() => {
      if (this.chat.channels().length && !this.chat.channel()) {
        this.router.navigateByUrl('/chat', { replaceUrl: true });
      }
    });
  }

  send(text: string): void {
    this.chat.send(text);
    this.messageList().scrollToLatest();
  }

  leave(): void {
    this.isLeaving.set(true);
    this.leaveErrorKey.set(null);

    this.identityService
      .leave()
      .pipe(
        catchError((error: unknown) => {
          this.leaveErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isLeaving.set(false)),
      )
      .subscribe();
  }
}
