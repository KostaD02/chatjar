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
import { Router } from '@angular/router';

import { catchError, EMPTY, finalize, Observable, tap } from 'rxjs';

import { ActorRef, DmChannel, ReceivedMessage } from '@chatjar/infra';

import { LayoutService } from '@chatjar/client/infra/core';
import { MenuItem } from '@chatjar/client/infra/types';
import { DrawerComponent, MenuComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { ChatService, DmService } from '@chatjar/client/chat/data-access';
import {
  ChannelIconComponent,
  ChannelListComponent,
  DmDialogComponent,
  MessageComposerComponent,
  MessageListComponent,
  ReportDialogComponent,
} from '@chatjar/client/chat/ui';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

type DmAction = 'block' | 'unblock' | 'hide';

@Component({
  selector: 'cj-chat',
  imports: [
    ChannelIconComponent,
    ChannelListComponent,
    DmDialogComponent,
    DrawerComponent,
    MenuComponent,
    MessageComposerComponent,
    MessageListComponent,
    ModerationDialogComponent,
    ReportDialogComponent,
    TranslatePipe,
  ],
  providers: [ChatService],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComponent {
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
  readonly dmActions = computed<MenuItem<DmAction>[]>(() => [
    this.dm()?.isBlocked
      ? { id: 'unblock', labelKey: 'ui.dm.unblock', icon: 'ban' }
      : { id: 'block', labelKey: 'ui.dm.block', icon: 'ban' },
    {
      id: 'hide',
      labelKey: 'ui.dm.hide',
      icon: 'hide',
      hintKey: 'ui.dm.hide_hint',
    },
  ]);
  // * The number is for the whole server, so it would mislead in private places
  readonly online = computed(() => {
    const channel = this.chat.channel();

    return channel?.type === 'room' && !channel.isRestricted
      ? this.chat.online()
      : null;
  });
  readonly hasUnread = computed(() =>
    this.chat
      .channels()
      .some(({ id, isUnread }) => isUnread && id !== this.chat.channel()?.id),
  );
  readonly isAdmin = this.identityService.isAdmin;
  readonly isMobileView = inject(LayoutService).isMobileView;
  readonly isListOpen = signal(false);
  readonly isPending = signal(false);
  readonly isAddingDm = signal(false);
  readonly errorKey = signal<string | null>(null);
  readonly selectedMessage = signal<ReceivedMessage | null>(null);
  readonly messageList = viewChild.required(MessageListComponent);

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

  messageAuthor({ name }: ActorRef): void {
    this.run(
      this.dmService
        .open({ username: name })
        .pipe(tap((channel) => this.openDm(channel))),
    );
  }

  startDm(): void {
    this.isListOpen.set(false);
    this.isAddingDm.set(true);
  }

  openDm(channel: DmChannel): void {
    this.isAddingDm.set(false);
    this.chat.addChannel(channel);
    this.router.navigate(['/chat', channel.id]);
  }

  act(action: DmAction, { id }: DmChannel): void {
    const requests: Record<DmAction, () => Observable<unknown>> = {
      block: () => this.dmService.block(id),
      unblock: () => this.dmService.unblock(id),
      hide: () =>
        this.dmService.hide(id).pipe(tap(() => this.chat.removeChannel(id))),
    };

    this.run(requests[action]());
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
