import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  catchError,
  EMPTY,
  finalize,
  map,
  Observable,
  retry,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import {
  Channel,
  ChatEvent,
  MessagePage,
  parseMessage,
  ReadyFrame,
  ReceivedMessage,
  ServerFrame,
  UnparsedMessage,
} from '@chatjar/infra';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { getRetryDelay } from './backoff';
import { isContinuedBy, mergeMessages } from './merge-messages';
import { createNonce } from './nonce';
import { RealtimeService } from './realtime.service';

const IDENTITY_CHECK_DELAY_MS = 1000;

export interface OutgoingMessage {
  nonce: string;
  channelId: string;
  text: string;
  errorKey: string | null;
}

interface History {
  messages: ReceivedMessage[];
  hasMore: boolean;
}

interface LatestHistory extends History {
  known: Set<ReceivedMessage>;
}

@Injectable()
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly identityService = inject(IdentityService);
  private readonly realtimeService = inject(RealtimeService);

  private readonly refresh$ = new Subject<string>();
  private readonly _channel = signal<Channel | null>(null);
  private readonly _messages = signal<ReceivedMessage[]>([]);
  private readonly _outbox = signal<OutgoingMessage[]>([]);
  private readonly _hasMore = signal(false);
  private readonly _isLoaded = signal(false);
  private readonly _isLoadingOlder = signal(false);
  private readonly _historyErrorKey = signal<string | null>(null);

  readonly isConnected = this.realtimeService.isConnected;
  readonly channel = this._channel.asReadonly();
  readonly messages = this._messages.asReadonly();
  readonly outbox = this._outbox.asReadonly();
  readonly hasMore = this._hasMore.asReadonly();
  readonly isLoaded = this._isLoaded.asReadonly();
  readonly isLoadingOlder = this._isLoadingOlder.asReadonly();
  readonly historyErrorKey = this._historyErrorKey.asReadonly();

  private readonly deletedIds = new Set<string>();
  private lastSeq = 0;

  constructor() {
    this.refresh$
      .pipe(
        switchMap((channelId) => this.fetchLatest(channelId)),
        tap((history) => this.applyLatest(history)),
        takeUntilDestroyed(),
      )
      .subscribe();

    this.realtimeService.frames$
      .pipe(
        tap((frame) => this.handleFrame(frame)),
        // * Another tab may be signing in, so give its new cookie time to arrive
        catchError((_, reconnect) =>
          timer(IDENTITY_CHECK_DELAY_MS).pipe(
            switchMap(() => this.identityService.load()),
            switchMap(({ actor }) => (actor ? reconnect : EMPTY)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  send(text: string): void {
    const channel = this._channel();

    if (!channel) {
      return;
    }

    const message: OutgoingMessage = {
      nonce: createNonce(),
      channelId: channel.id,
      text,
      errorKey: null,
    };

    this._outbox.update((outbox) => [...outbox, message]);
    this.transmit(message);
  }

  retry(message: OutgoingMessage): void {
    this.setOutgoingError(message.nonce, null);
    this.transmit(message);
  }

  discard({ nonce }: OutgoingMessage): void {
    this._outbox.update((outbox) =>
      outbox.filter((message) => message.nonce !== nonce),
    );
  }

  loadOlder(): void {
    const channel = this._channel();
    const before = this._messages()[0]?.seq;

    if (!channel || !before || this._isLoadingOlder()) {
      return;
    }

    this._isLoadingOlder.set(true);
    this._historyErrorKey.set(null);

    this.fetchHistory(channel.id, before)
      .pipe(
        tap((history) => this.applyOlder(history, before)),
        catchError((error: unknown) => {
          this._historyErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this._isLoadingOlder.set(false)),
      )
      .subscribe();
  }

  private handleFrame(frame: ServerFrame): void {
    switch (frame.type) {
      case 'ready':
        this.start(frame);
        break;
      case 'ack':
        this.addMessage(frame.message);
        break;
      case 'error':
        this.setOutgoingError(frame.nonce, frame.errorKeys[0]);
        break;
      case 'event':
        this.handleEvent(frame.event);
        break;
    }
  }

  private handleEvent(event: ChatEvent): void {
    switch (event.type) {
      case 'message.created':
        this.addMessage(event.data.message);
        break;
      case 'message.deleted':
        this.deletedIds.add(event.data.messageId);
        this.setMessages(this._messages());
        break;
    }
  }

  private start({ actor, channels }: ReadyFrame): void {
    const channel = channels.find(({ isMain }) => isMain) ?? null;

    // * Another tab can switch identities while this one is offline
    if (actor.id !== this.identityService.actor()?.id) {
      this._outbox.set([]);
      this.identityService.setActor(actor);
    }

    this._channel.set(channel);
    this._outbox()
      .filter(({ errorKey }) => !errorKey)
      .forEach((message) => this.transmit(message));

    if (channel) {
      this.refresh$.next(channel.id);
    }
  }

  private transmit({ channelId, nonce, text }: OutgoingMessage): void {
    this.realtimeService.send({
      type: 'message.send',
      channelId,
      nonce,
      message: { kind: 'text', content: { text } },
    });
  }

  private addMessage(unparsed: UnparsedMessage): void {
    const message = parseMessage(unparsed);

    if (message.channelId !== this._channel()?.id) {
      return;
    }

    // * A skipped number means some messages never arrived
    if (this._isLoaded() && message.seq > this.lastSeq + 1) {
      this.refresh$.next(message.channelId);
    }

    this.setMessages(mergeMessages(this._messages(), [message]));
    this._outbox.update((outbox) =>
      outbox.filter(({ nonce }) => nonce !== message.nonce),
    );
  }

  private setOutgoingError(
    nonce: string | null,
    errorKey: string | null,
  ): void {
    this._outbox.update((outbox) =>
      outbox.map((message) =>
        message.nonce === nonce ? { ...message, errorKey } : message,
      ),
    );
  }

  private applyLatest({ messages, hasMore, known }: LatestHistory): void {
    const firstSeq = messages[0]?.seq ?? 0;
    // * A known message that is missing from the latest page was deleted
    const current = this._messages().filter(
      (message) => message.seq < firstSeq || !known.has(message),
    );

    if (this._isLoaded() && isContinuedBy(this._messages(), messages)) {
      this.setMessages(mergeMessages(current, messages));
      return;
    }

    const newer = current.filter(({ seq }) => seq > firstSeq);

    this.setMessages(mergeMessages(newer, messages));
    this._hasMore.set(hasMore);
    this._isLoaded.set(true);
  }

  private applyOlder({ messages, hasMore }: History, before: number): void {
    // * A refresh may have replaced the list in the meantime
    if (this._messages()[0]?.seq !== before) {
      return;
    }

    this.setMessages(mergeMessages(this._messages(), messages));
    this._hasMore.set(hasMore);
  }

  private setMessages(messages: ReceivedMessage[]): void {
    this.lastSeq = Math.max(
      this.lastSeq,
      messages[messages.length - 1]?.seq ?? 0,
    );
    this._messages.set(messages.filter(({ id }) => !this.deletedIds.has(id)));
  }

  private fetchLatest(channelId: string): Observable<LatestHistory> {
    const known = new Set(this._messages());

    return this.fetchHistory(channelId).pipe(
      retry({ delay: (_, attempt) => timer(getRetryDelay(attempt)) }),
      map((history) => ({ ...history, known })),
    );
  }

  private fetchHistory(
    channelId: string,
    before?: number,
  ): Observable<History> {
    return this.http
      .get<
        MessagePage<UnparsedMessage>
      >(`/api/channels/${channelId}/messages`, { params: before ? { before } : {} })
      .pipe(
        map(({ messages, hasMore }) => ({
          messages: messages.map(parseMessage),
          hasMore,
        })),
      );
  }
}
