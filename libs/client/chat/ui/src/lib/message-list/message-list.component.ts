import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { map, timer } from 'rxjs';

import { ActorRef, Message, ReceivedMessage } from '@chatjar/infra';

import { MenuItem } from '@chatjar/client/infra/types';
import {
  ActorChipComponent,
  ImageComponent,
  MenuComponent,
} from '@chatjar/client/infra/ui';

import { OutgoingMessage } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { MarkdownComponent } from '@chatjar/client/markdown/ui';

import { MessageTimePipe } from './message-time.pipe';

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const DAY_CHECK_MS = 60 * 1000;
const LATEST_MARGIN_PX = 50;

type MessageAction = 'message' | 'edit' | 'delete' | 'report' | 'moderate';

const ACTIONS: Record<MessageAction, MenuItem<MessageAction>> = {
  message: { id: 'message', labelKey: 'ui.dm.open', icon: 'chat' },
  edit: { id: 'edit', labelKey: 'ui.chat.edit', icon: 'edit' },
  delete: {
    id: 'delete',
    labelKey: 'ui.chat.delete',
    icon: 'trash',
    isDanger: true,
  },
  report: { id: 'report', labelKey: 'ui.report.open', icon: 'flag' },
  moderate: { id: 'moderate', labelKey: 'ui.admin.moderate', icon: 'shield' },
};

@Component({
  selector: 'cj-message-list',
  imports: [
    ActorChipComponent,
    ImageComponent,
    MarkdownComponent,
    MenuComponent,
    MessageTimePipe,
    TranslatePipe,
  ],
  templateUrl: './message-list.component.html',
  styleUrl: './message-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageListComponent {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly messages = input.required<readonly ReceivedMessage[]>();
  readonly outbox = input.required<readonly OutgoingMessage[]>();
  readonly actorId = input.required<string | undefined>();
  readonly isLoaded = input.required<boolean>();
  readonly hasMore = input.required<boolean>();
  readonly isLoadingOlder = input.required<boolean>();
  readonly errorKey = input.required<string | null>();
  readonly canModerate = input(false);
  readonly canMessage = input(false);
  readonly canEdit = input(true);
  readonly editedId = input<string>();

  readonly loadOlder = output<void>();
  readonly retry = output<OutgoingMessage>();
  readonly discard = output<OutgoingMessage>();
  readonly selected = output<ReceivedMessage>();
  readonly authorSelected = output<ActorRef>();
  readonly edit = output<Message>();
  readonly delete = output<ReceivedMessage>();

  readonly locale = inject(I18nService).locale;
  readonly today = toSignal(
    timer(0, DAY_CHECK_MS).pipe(map(() => new Date().toDateString())),
    { initialValue: new Date().toDateString() },
  );
  readonly isEmpty = computed(
    () => this.isLoaded() && !this.messages().length && !this.outbox().length,
  );
  readonly rows = computed(() =>
    this.messages().map((message, i, messages) => {
      const isOwn = message.author.id === this.actorId();
      const canMessage =
        this.canMessage() && !isOwn && message.author.kind !== 'guest';

      return {
        message,
        isOwn,
        canMessage,
        imageUrl: `/api/channels/${message.channelId}/messages/${message.id}/image`,
        isGrouped:
          !message.editedAt && this.isSameGroup(messages[i - 1], message),
        actions: isOwn
          ? this.getOwnActions(message)
          : this.getActions(canMessage),
      };
    }),
  );

  act(action: MessageAction, message: ReceivedMessage): void {
    switch (action) {
      case 'message':
        this.authorSelected.emit(message.author);
        break;
      case 'edit':
        this.edit.emit(message as Message);
        break;
      case 'delete':
        this.delete.emit(message);
        break;
      default:
        this.selected.emit(message);
    }
  }

  isAtLatest(): boolean {
    return this.element.nativeElement.scrollTop > -LATEST_MARGIN_PX;
  }

  scrollToLatest(): void {
    this.element.nativeElement.scrollTop = 0;
  }

  private getOwnActions({ kind }: ReceivedMessage): MenuItem<MessageAction>[] {
    return [
      ...(this.canEdit() && kind !== 'unsupported' ? [ACTIONS.edit] : []),
      ACTIONS.delete,
    ];
  }

  private getActions(canMessage: boolean): MenuItem<MessageAction>[] {
    return [
      ...(canMessage ? [ACTIONS.message] : []),
      this.canModerate() ? ACTIONS.moderate : ACTIONS.report,
    ];
  }

  private isSameGroup(
    previous: ReceivedMessage | undefined,
    message: ReceivedMessage,
  ): boolean {
    return (
      previous?.author.id === message.author.id &&
      Date.parse(message.createdAt) - Date.parse(previous.createdAt) <
        GROUP_WINDOW_MS
    );
  }
}
