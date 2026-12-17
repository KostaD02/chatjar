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

import { ActorRef, ReceivedMessage } from '@chatjar/infra';

import { OutgoingMessage } from '@chatjar/client/chat/data-access';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { MessageTimePipe } from './message-time.pipe';

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const DAY_CHECK_MS = 60 * 1000;
const LATEST_MARGIN_PX = 50;

@Component({
  selector: 'cj-message-list',
  imports: [MessageTimePipe, TranslatePipe],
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

  readonly loadOlder = output<void>();
  readonly retry = output<OutgoingMessage>();
  readonly discard = output<OutgoingMessage>();
  readonly selected = output<ReceivedMessage>();
  readonly authorSelected = output<ActorRef>();

  readonly locale = inject(I18nService).locale;
  readonly today = toSignal(
    timer(0, DAY_CHECK_MS).pipe(map(() => new Date().toDateString())),
    { initialValue: new Date().toDateString() },
  );
  readonly isEmpty = computed(
    () => this.isLoaded() && !this.messages().length && !this.outbox().length,
  );
  readonly rows = computed(() =>
    this.messages().map((message, i, messages) => ({
      message,
      isOwn: message.author.id === this.actorId(),
      isGrouped: this.isSameGroup(messages[i - 1], message),
    })),
  );

  // * The list is turned around, so it starts at the bottom
  isAtLatest(): boolean {
    return this.element.nativeElement.scrollTop > -LATEST_MARGIN_PX;
  }

  scrollToLatest(): void {
    this.element.nativeElement.scrollTop = 0;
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
