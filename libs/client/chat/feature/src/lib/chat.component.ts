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

import {
  catchError,
  EMPTY,
  finalize,
  Observable,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { ActorRef, DmChannel, ReceivedMessage } from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { AdminService } from '@chatjar/client/admin/data-access';
import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { ChatService, DmService } from '@chatjar/client/chat/data-access';
import {
  ChannelListComponent,
  DmDialogComponent,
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
    DmDialogComponent,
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
  private readonly dmService = inject(DmService);
  private readonly identityService = inject(IdentityService);
  private readonly router = inject(Router);

  readonly channelId = input<string>();

  readonly chat = inject(ChatService);
  readonly actor = this.identityService.actor;
  readonly canMessage = computed(() => this.actor()?.kind === 'user');
  readonly hasList = computed(
    () => this.canMessage() || this.chat.channels().length > 1,
  );
  readonly dm = computed(() => {
    const channel = this.chat.channel();

    return channel?.type === 'dm' ? channel : null;
  });
  // * The number is for the whole server, so it would mislead in private places
  readonly online = computed(() => {
    const channel = this.chat.channel();

    return channel?.type === 'room' && !channel.isRestricted
      ? this.chat.online()
      : null;
  });
  readonly isAdmin = this.identityService.isAdmin;
  readonly isPending = signal(false);
  readonly isAddingDm = signal(false);
  readonly errorKey = signal<string | null>(null);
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
        this.errorKey.set(null);
        this.chat.open(channelId);
      });
    });

    // * A tab can stay open for days
    effect(() => {
      if (this.chat.messages().length && this.messageList().isAtLatest()) {
        untracked(() => this.chat.dropOldest());
      }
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
    this.run(this.identityService.leave());
  }

  messageAuthor({ name }: ActorRef): void {
    this.run(
      this.dmService
        .open({ username: name })
        .pipe(tap((channel) => this.openDm(channel))),
    );
  }

  openDm(channel: DmChannel): void {
    this.isAddingDm.set(false);
    this.chat.addChannel(channel);
    this.router.navigate(['/chat', channel.id]);
  }

  setBlocked(channelId: string, isBlocked: boolean): void {
    this.run(
      isBlocked
        ? this.dmService.block(channelId)
        : this.dmService.unblock(channelId),
    );
  }

  hide(channelId: string): void {
    this.run(
      this.dmService
        .hide(channelId)
        .pipe(tap(() => this.chat.removeChannel(channelId))),
    );
  }

  private run(request: Observable<unknown>): void {
    this.isPending.set(true);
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
