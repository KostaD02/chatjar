import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { catchError, EMPTY, finalize, Observable, tap } from 'rxjs';

import { ActorRef, DmChannel, Message, ReceivedMessage } from '@chatjar/infra';

import { LayoutService } from '@chatjar/client/infra/core';
import { MenuItem } from '@chatjar/client/infra/types';
import { DrawerComponent, MenuComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ModerationDialogComponent } from '@chatjar/client/admin/ui';
import { ChatService, DmService } from '@chatjar/client/chat/data-access';
import {
  ChannelIconComponent,
  ChannelListComponent,
  DeleteDialogComponent,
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
    DeleteDialogComponent,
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
  private readonly injector = inject(Injector);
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
  readonly deletedMessage = signal<ReceivedMessage | null>(null);
  readonly editedId = signal<string | null>(null);
  readonly editedText = signal('');
  readonly editedMessage = computed(() =>
    this.chat.messages().find(({ id }) => id === this.editedId()),
  );
  readonly text = computed(() =>
    this.editedMessage() ? this.editedText() : this.chat.draft(),
  );
  readonly messageList = viewChild.required(MessageListComponent);
  private readonly composer = viewChild(MessageComposerComponent);

  constructor() {
    effect(() => {
      if (!this.actor()) {
        this.router.navigateByUrl('/');
      }
    });

    effect(() => {
      const channelId = this.channelId();

      untracked(() => {
        this.selectedMessage.set(null);
        this.deletedMessage.set(null);
        this.editedId.set(null);
        this.errorKey.set(null);
        this.chat.open(channelId);
      });
    });

    effect(() => {
      if (this.chat.messages().length && this.messageList().isAtLatest()) {
        untracked(() => this.chat.dropOldest());
      }
    });

    effect(() => {
      if (this.chat.channels().length && !this.chat.channel()) {
        this.router.navigateByUrl('/chat', { replaceUrl: true });
      }
    });
  }

  setText(text: string): void {
    if (this.editedMessage()) {
      this.editedText.set(text);
    } else {
      this.chat.setDraft(text);
    }
  }

  send(text: string): void {
    const message = this.editedMessage();

    if (message) {
      this.run(
        this.chat.edit(message, text).pipe(tap(() => this.stopEditing())),
      );
      return;
    }

    this.errorKey.set(null);
    this.chat.send(text);
    this.messageList().scrollToLatest();
  }

  onDrag(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
    }
  }

  onDrop(event: DragEvent): void {
    this.onDrag(event);
    this.composer()?.attach(event.dataTransfer?.files);
  }

  attach(file: File): void {
    this.run(this.chat.attach(file));
  }

  startEditing({ id, content }: Message): void {
    this.editedText.set(content.text);
    this.editedId.set(id);
    this.focusComposer();
  }

  stopEditing(): void {
    this.editedId.set(null);
    this.errorKey.set(null);
    this.focusComposer();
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

  // * After the render, because a closing menu takes the focus back first
  private focusComposer(): void {
    afterNextRender(() => this.composer()?.focus(), {
      injector: this.injector,
    });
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
