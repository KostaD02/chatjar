import { HttpClient } from '@angular/common/http';
import {
  computed,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  catchError,
  defer,
  EMPTY,
  finalize,
  map,
  Observable,
  retry,
  Subject,
  switchMap,
  takeUntil,
  tap,
  timer,
} from 'rxjs';

import {
  Channel,
  ChatEvent,
  MessagePage,
  MessageUpdate,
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
import { OutboxService, OutgoingMessage } from './outbox.service';
import { OutgoingImage, prepareImage } from './prepare-image';
import { ReadPositionService } from './read-position.service';
import { RealtimeService } from './realtime.service';

const IDENTITY_CHECK_DELAY_MS = 1000;
const MAX_MESSAGES = 500;
const KEPT_MESSAGES = 200;

export type ListedChannel = Channel & { title: string; isUnread: boolean };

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
  private readonly outboxService = inject(OutboxService);
  private readonly realtimeService = inject(RealtimeService);
  private readonly readPositions = inject(ReadPositionService);

  private readonly refresh$ = new Subject<string>();
  private readonly switch$ = new Subject<void>();
  private readonly openId = signal<string | undefined>(undefined);
  private readonly _channels = signal<Channel[]>([]);
  private readonly _messages = signal<ReceivedMessage[]>([]);
  private readonly drafts = signal<Record<string, string>>({});
  private readonly images = signal<Record<string, OutgoingImage | null>>({});
  private readonly _online = signal<number | null>(null);
  private readonly _hasMore = signal(false);
  private readonly _isLoaded = signal(false);
  private readonly _isLoadingOlder = signal(false);
  private readonly _historyErrorKey = signal<string | null>(null);

  readonly isConnected = this.realtimeService.isConnected;
  readonly online = computed(() =>
    this.isConnected() ? this._online() : null,
  );
  readonly channels = computed<ListedChannel[]>(() =>
    [
      ...this._channels()
        .filter(({ type }) => type === 'room')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      ...this._channels()
        .filter(({ type }) => type === 'dm')
        .sort((a, b) => this.activeAt(b).localeCompare(this.activeAt(a))),
    ].map((channel) => ({
      ...channel,
      title: this.toTitle(channel),
      isUnread: this.readPositions.isUnread(channel),
    })),
  );
  readonly channel = computed(
    () =>
      this.channels().find((channel) =>
        this.openId()
          ? channel.id === this.openId()
          : channel.type === 'room' && channel.isMain,
      ) ?? null,
  );
  readonly messages = this._messages.asReadonly();
  readonly outbox = computed(() =>
    this.outboxService
      .messages()
      .filter(({ channelId }) => channelId === this.channel()?.id),
  );
  readonly draft = computed(
    () => this.drafts()[this.channel()?.id ?? ''] ?? '',
  );
  readonly image = computed(
    () => this.images()[this.channel()?.id ?? ''] ?? null,
  );
  readonly hasMore = this._hasMore.asReadonly();
  readonly isLoaded = this._isLoaded.asReadonly();
  readonly isLoadingOlder = this._isLoadingOlder.asReadonly();
  readonly historyErrorKey = this._historyErrorKey.asReadonly();

  private readonly deletedIds = new Set<string>();
  private readonly edits = new Map<string, ReceivedMessage>();
  private lastSeq = 0;

  constructor() {
    effect(() => {
      const channel = this.channel();

      if (channel && this._isLoaded()) {
        untracked(() => this.readPositions.markRead(channel));
      }
    });

    this.refresh$
      .pipe(
        switchMap((channelId) =>
          this.fetchLatest(channelId).pipe(takeUntil(this.switch$)),
        ),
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

  open(channelId?: string): void {
    this.switch$.next();
    this.openId.set(channelId);
    this._messages.set([]);
    this._hasMore.set(false);
    this._isLoaded.set(false);
    this._historyErrorKey.set(null);
    this.lastSeq = 0;
    this.refresh();
  }

  addChannel(channel: Channel): void {
    this._channels.update((channels) =>
      channels.some(({ id }) => id === channel.id)
        ? channels.map((current) =>
            current.id === channel.id ? channel : current,
          )
        : [...channels, channel],
    );
  }

  removeChannel(channelId: string): void {
    this._channels.update((channels) =>
      channels.filter(({ id }) => id !== channelId),
    );
  }

  send(text: string): void {
    const channel = this.channel();
    const message =
      channel && this.outboxService.add(channel.id, text, this.image());

    if (message) {
      this.setImage(channel.id, null);
      this.transmit(message);
    }
  }

  attach(file: File): Observable<OutgoingImage> {
    const channel = this.channel();

    return channel
      ? defer(() => prepareImage(file)).pipe(
          tap((image) => this.setImage(channel.id, image)),
        )
      : EMPTY;
  }

  detach(): void {
    const channel = this.channel();

    if (channel) {
      this.setImage(channel.id, null);
    }
  }

  setDraft(text: string): void {
    const channel = this.channel();

    if (channel) {
      this.drafts.update((drafts) => ({ ...drafts, [channel.id]: text }));
    }
  }

  edit(
    { id, channelId }: ReceivedMessage,
    text: string,
  ): Observable<UnparsedMessage> {
    const update: MessageUpdate = { content: { text } };

    return this.http
      .patch<UnparsedMessage>(
        `/api/channels/${channelId}/messages/${id}`,
        update,
      )
      .pipe(tap((message) => this.applyEdit(message)));
  }

  delete({ id, channelId }: ReceivedMessage): Observable<void> {
    return this.http
      .delete<void>(`/api/channels/${channelId}/messages/${id}`)
      .pipe(tap(() => this.applyDeletion(id)));
  }

  retry(message: OutgoingMessage): void {
    this.outboxService.setError(message.nonce, null);
    this.transmit(message);
  }

  discard({ nonce }: OutgoingMessage): void {
    this.outboxService.remove(nonce);
  }

  loadOlder(): void {
    const channel = this.channel();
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
        takeUntil(this.switch$),
        finalize(() => this._isLoadingOlder.set(false)),
      )
      .subscribe();
  }

  dropOldest(): void {
    if (this._messages().length > MAX_MESSAGES) {
      this._messages.update((messages) => messages.slice(-KEPT_MESSAGES));
      this._hasMore.set(true);
    }
  }

  private handleFrame(frame: ServerFrame): void {
    switch (frame.type) {
      case 'ready':
        this.start(frame);
        break;
      case 'presence':
        this._online.set(frame.online);
        break;
      case 'ack':
        this.addMessage(frame.message);
        break;
      case 'error':
        this.outboxService.setError(frame.nonce, frame.errorKeys[0]);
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
      case 'message.updated':
        this.applyEdit(event.data.message);
        break;
      case 'message.deleted':
        this.applyDeletion(event.data.messageId);
        break;
      case 'channel.created':
      case 'channel.updated':
        this.addChannel(event.data.channel);
        break;
      case 'channel.deleted':
        this.removeChannel(event.channelId);
        break;
      case 'channel.read':
        this.readPositions.apply(event.channelId, event.data.seq);
        break;
    }
  }

  private start({ actor, channels }: ReadyFrame): void {
    if (actor.id !== this.identityService.actor()?.id) {
      this.identityService.setActor(actor);
      this.identityService.load().subscribe();
    }

    this.outboxService.dropForeign();

    this.readPositions.sync(channels, actor);
    this._channels.set(channels);
    this.outboxService
      .messages()
      .filter(({ image, errorKey }) => !image && !errorKey)
      .forEach((message) => this.transmit(message));

    this.refresh();
  }

  private refresh(): void {
    const channel = this.channel();

    if (channel) {
      this.refresh$.next(channel.id);
    }
  }

  private toTitle(channel: Channel): string {
    if (channel.type === 'room') {
      return channel.name;
    }

    const actorId = this.identityService.actor()?.id;

    return channel.members.find(({ id }) => id !== actorId)?.name ?? '';
  }

  private activeAt(channel: Channel): string {
    return channel.lastMessageAt ?? channel.createdAt;
  }

  private setLastSeq({ channelId, seq, createdAt }: UnparsedMessage): void {
    this._channels.update((channels) =>
      channels.map((channel) =>
        channel.id === channelId && channel.lastSeq < seq
          ? { ...channel, lastSeq: seq, lastMessageAt: createdAt }
          : channel,
      ),
    );
  }

  private setImage(channelId: string, image: OutgoingImage | null): void {
    this.images.update((images) => ({ ...images, [channelId]: image }));
  }

  private upload(
    { channelId, nonce, text }: OutgoingMessage,
    { blob }: OutgoingImage,
  ): void {
    const body = new FormData();
    body.append('image', blob);
    body.append('text', text);
    body.append('nonce', nonce);

    this.http
      .post<UnparsedMessage>(`/api/channels/${channelId}/messages/image`, body)
      .pipe(
        tap((message) => this.addMessage(message)),
        catchError((error: unknown) => {
          this.outboxService.setError(nonce, extractErrorKey(error));
          return EMPTY;
        }),
      )
      .subscribe();
  }

  private transmit(message: OutgoingMessage): void {
    const { channelId, nonce, text, image } = message;

    if (image) {
      this.upload(message, image);
      return;
    }

    this.realtimeService.send({
      type: 'message.send',
      channelId,
      nonce,
      message: { kind: 'text', content: { text } },
    });
  }

  private addMessage(unparsed: UnparsedMessage): void {
    const message = parseMessage(unparsed);

    if (message.author.id === this.identityService.actor()?.id) {
      this.readPositions.markSent(message.channelId, message.seq);
    }

    this.setLastSeq(message);
    this.outboxService.remove(message.nonce);

    if (message.channelId !== this.channel()?.id) {
      return;
    }

    if (this._isLoaded() && message.seq > this.lastSeq + 1) {
      this.refresh$.next(message.channelId);
    }

    this.setMessages(mergeMessages(this._messages(), [message]));
  }

  private applyEdit(unparsed: UnparsedMessage): void {
    const message = parseMessage(unparsed);

    this.edits.set(message.id, this.toLatest(message));
    this.setMessages(this._messages());
  }

  private applyDeletion(messageId: string): void {
    this.deletedIds.add(messageId);
    this.setMessages(this._messages());
  }

  private toLatest(message: ReceivedMessage): ReceivedMessage {
    const edit = this.edits.get(message.id);

    return edit && (edit.editedAt ?? '') > (message.editedAt ?? '')
      ? edit
      : message;
  }

  private applyLatest({ messages, hasMore, known }: LatestHistory): void {
    const firstSeq = messages[0]?.seq ?? 0;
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
    this._messages.set(
      messages
        .filter(({ id }) => !this.deletedIds.has(id))
        .map((message) => this.toLatest(message)),
    );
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
      .get<MessagePage<UnparsedMessage>>(
        `/api/channels/${channelId}/messages`,
        { params: before ? { before } : {} },
      )
      .pipe(
        map(({ messages, hasMore }) => ({
          messages: messages.map(parseMessage),
          hasMore,
        })),
      );
  }
}
