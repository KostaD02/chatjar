import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  firstValueFrom,
  merge,
  of,
  Subject,
  switchMap,
  throwError,
} from 'rxjs';

import {
  ActorRef,
  Channel,
  ChatEvent,
  ExceptionStatusKeys,
  Identity,
  Message,
  ReadyFrame,
  SendMessageFrame,
  ServerFrame,
  UnparsedMessage,
} from '@chatjar/infra';

import { NETWORK_ERROR_KEY } from '@chatjar/client/infra/util';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { ChatService } from './chat.service';
import { OutboxService } from './outbox.service';
import { prepareImage } from './prepare-image';
import { RealtimeService } from './realtime.service';

vi.mock('./prepare-image', () => ({ prepareImage: vi.fn() }));

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const HISTORY_URL = '/api/channels/channel-1/messages';

const READY: ReadyFrame = {
  type: 'ready',
  actor: GUEST,
  channels: [
    {
      id: 'channel-1',
      type: 'room',
      slug: 'main',
      name: 'Main',
      isMain: true,
      isRestricted: false,
      lastSeq: 0,
      lastMessageAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
};

const RANDOM: Channel = {
  id: 'channel-2',
  type: 'room',
  slug: 'random',
  name: 'Random',
  isMain: false,
  isRestricted: false,
  lastSeq: 0,
  lastMessageAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};
const BOTH = { ...READY, channels: [...READY.channels, RANDOM] };

const buildMessage = (
  seq: number,
  changes: Partial<UnparsedMessage> = {},
): Message =>
  ({
    id: `message-${seq}`,
    channelId: 'channel-1',
    seq,
    kind: 'text',
    author: GUEST,
    content: { text: `text ${seq}` },
    nonce: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    editedAt: null,
    ...changes,
  }) as Message;

const buildEvent = (message: Message): ServerFrame => ({
  type: 'event',
  event: {
    id: 'event-1',
    version: 1,
    type: 'message.created',
    occurredAt: message.createdAt,
    channelId: message.channelId,
    data: { message },
  },
});

const buildDeletion = (seq: number) =>
  ({
    type: 'event',
    event: { type: 'message.deleted', data: { messageId: `message-${seq}` } },
  }) as ServerFrame;

const buildUpdate = (message: Message) =>
  ({
    type: 'event',
    event: { type: 'message.updated', data: { message } },
  }) as ServerFrame;

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => buildMessage(from + i));

const setup = () => {
  localStorage.clear();

  const frames$ = new Subject<ServerFrame>();
  const sent: SendMessageFrame[] = [];
  const actor = signal<ActorRef | null>(GUEST);
  const refused$ = new Subject<void>();
  const isConnected = signal(true);
  const load = vi.fn(() =>
    of<Identity>({
      actor: null,
      needsSetup: false,
      isAdmin: false,
      ban: null,
      allowsGuests: true,
    }),
  );
  const realtime = {
    frames$: merge(
      frames$,
      refused$.pipe(switchMap(() => throwError(() => new Error('refused')))),
    ),
    isConnected,
    send: (frame: SendMessageFrame) => sent.push(frame),
  };

  TestBed.configureTestingModule({
    providers: [
      ChatService,
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: RealtimeService, useValue: realtime },
      {
        provide: IdentityService,
        useValue: {
          actor,
          load,
          setActor: (next: ActorRef) => actor.set(next),
        },
      },
    ],
  });

  const service = TestBed.inject(ChatService);
  const http = TestBed.inject(HttpTestingController);
  const flushHistory = (messages: UnparsedMessage[], hasMore = false) =>
    http.expectOne(HISTORY_URL).flush({ messages, hasMore });
  const seqs = () => service.messages().map(({ seq }) => seq);

  return {
    service,
    http,
    isConnected,
    frames$,
    refused$,
    load,
    sent,
    actor,
    flushHistory,
    seqs,
  };
};

describe('ChatService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  it('knows how many people are online while connected', () => {
    const { service, frames$, isConnected } = setup();

    expect(service.online()).toBeNull();

    frames$.next({ type: 'presence', online: 3 });

    expect(service.online()).toBe(3);

    isConnected.set(false);

    expect(service.online()).toBeNull();
  });

  describe('history', () => {
    it('loads the latest messages once connected', () => {
      const { service, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);

      expect(service.channel()?.title).toBe('Main');
      expect(service.isLoaded()).toBe(false);

      flushHistory(range(1, 3), true);

      expect(seqs()).toEqual([1, 2, 3]);
      expect(service.hasMore()).toBe(true);
      expect(service.isLoaded()).toBe(true);
    });

    it('keeps messages that arrive while history loads', () => {
      const { frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      frames$.next(buildEvent(buildMessage(4)));
      flushHistory(range(1, 3));

      expect(seqs()).toEqual([1, 2, 3, 4]);
    });

    it('retries when loading fails', () => {
      vi.useFakeTimers();
      const { http, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      http.expectOne(HISTORY_URL).error(new ProgressEvent('error'));
      vi.advanceTimersByTime(1000);
      flushHistory(range(1, 2));

      expect(seqs()).toEqual([1, 2]);
    });

    it('fetches missed messages when a number is skipped', () => {
      const { frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 2));
      frames$.next(buildEvent(buildMessage(5)));
      flushHistory(range(1, 5));

      expect(seqs()).toEqual([1, 2, 3, 4, 5]);
    });

    it('keeps older messages after a short disconnect', () => {
      const { service, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 4));
      frames$.next(READY);
      flushHistory(range(3, 6), true);

      expect(seqs()).toEqual([1, 2, 3, 4, 5, 6]);
      expect(service.hasMore()).toBe(false);
    });

    it('starts over when too much was missed', () => {
      const { service, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 2));
      frames$.next(READY);
      flushHistory(range(8, 9), true);

      expect(seqs()).toEqual([8, 9]);
      expect(service.hasMore()).toBe(true);
    });

    it('shows unknown kinds as unsupported', () => {
      const { service, frames$, flushHistory } = setup();

      frames$.next(READY);
      flushHistory([{ ...buildMessage(1), kind: 'hologram' }]);

      expect(service.messages()[0]).toMatchObject({
        kind: 'unsupported',
        originalKind: 'hologram',
      });
    });

    it('loads older messages', () => {
      const { service, http, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(3, 4), true);
      service.loadOlder();
      service.loadOlder();

      expect(service.isLoadingOlder()).toBe(true);

      http
        .expectOne(`${HISTORY_URL}?before=3`)
        .flush({ messages: range(1, 2), hasMore: false });

      expect(seqs()).toEqual([1, 2, 3, 4]);
      expect(service.hasMore()).toBe(false);
      expect(service.isLoadingOlder()).toBe(false);
    });

    it('reports a failure to load older messages', () => {
      const { service, http, frames$, flushHistory } = setup();

      frames$.next(READY);
      flushHistory(range(3, 4), true);
      service.loadOlder();
      http
        .expectOne(`${HISTORY_URL}?before=3`)
        .error(new ProgressEvent('error'));

      expect(service.historyErrorKey()).toBe(NETWORK_ERROR_KEY);
      expect(service.isLoadingOlder()).toBe(false);
    });
  });

  describe('images', () => {
    const IMAGE = { blob: new Blob(['pixels']), width: 640, height: 480 };
    const UPLOAD_URL = `${HISTORY_URL}/image`;
    const attach = async () => {
      vi.mocked(prepareImage).mockResolvedValue(IMAGE);
      const context = setup();
      context.frames$.next(BOTH);
      context.flushHistory([]);
      await firstValueFrom(context.service.attach(new File([], 'photo')));

      return context;
    };

    it('keeps an image with its channel until it is sent or removed', async () => {
      const { service, http } = await attach();

      expect(service.image()).toBe(IMAGE);

      service.open('channel-2');
      http.expectOne('/api/channels/channel-2/messages').flush({
        messages: [],
        hasMore: false,
      });

      expect(service.image()).toBeNull();

      service.open('channel-1');
      http.expectOne(HISTORY_URL).flush({ messages: [], hasMore: false });

      expect(service.image()).toBe(IMAGE);

      service.detach();

      expect(service.image()).toBeNull();
    });

    it('uploads it with the text and shows the answer', async () => {
      const { service, http, sent, seqs } = await attach();

      service.send('look');

      expect(service.image()).toBeNull();
      expect(service.outbox()[0]).toMatchObject({ text: 'look', image: IMAGE });

      const upload = http.expectOne(UPLOAD_URL);
      const body = upload.request.body as FormData;
      const nonce = body.get('nonce') as string;

      expect(body.get('text')).toBe('look');
      expect(body.get('image')).toBeInstanceOf(Blob);
      expect(sent).toEqual([]);

      upload.flush(
        buildMessage(1, {
          kind: 'image',
          nonce,
          content: {
            text: 'look',
            type: 'image/webp',
            width: 640,
            height: 480,
          },
        }),
      );

      expect(seqs()).toEqual([1]);
      expect(service.outbox()).toEqual([]);
    });

    it('waits for a retry after a failure, also when it reconnects', async () => {
      const { service, http, frames$, flushHistory } = await attach();

      service.send('');
      http.expectOne(UPLOAD_URL).error(new ProgressEvent('error'));

      expect(service.outbox()[0].errorKey).toBe(NETWORK_ERROR_KEY);

      frames$.next(BOTH);
      flushHistory([]);
      http.expectNone(UPLOAD_URL);

      service.retry(service.outbox()[0]);

      http.expectOne(UPLOAD_URL);
    });
  });

  it('drops the oldest of very many messages, which can be loaded again', () => {
    const { service, http, frames$, flushHistory, seqs } = setup();

    frames$.next(READY);
    flushHistory(range(1, 500));
    service.dropOldest();

    expect(seqs()).toHaveLength(500);

    frames$.next(buildEvent(buildMessage(501)));
    service.dropOldest();

    expect(seqs()[0]).toBe(302);
    expect(seqs()).toHaveLength(200);
    expect(service.hasMore()).toBe(true);

    service.loadOlder();
    http
      .expectOne(`${HISTORY_URL}?before=302`)
      .flush({ messages: range(252, 301), hasMore: true });

    expect(seqs()[0]).toBe(252);
  });

  describe('outbox', () => {
    const setupLoaded = () => {
      const context = setup();

      context.frames$.next(READY);
      context.flushHistory([]);

      return context;
    };

    it('shows a message as outgoing until the server confirms it', () => {
      const { service, frames$, sent, seqs } = setupLoaded();

      service.send('hello');
      const [{ nonce, ...frame }] = sent;

      expect(frame).toEqual({
        type: 'message.send',
        channelId: 'channel-1',
        message: { kind: 'text', content: { text: 'hello' } },
      });
      expect(service.outbox()).toHaveLength(1);

      const message = buildMessage(1, { nonce });
      frames$.next(buildEvent(message));
      frames$.next({ type: 'ack', nonce, message });

      expect(service.outbox()).toEqual([]);
      expect(seqs()).toEqual([1]);
    });

    it('sends unconfirmed messages again after a reconnect', () => {
      const { service, frames$, sent, flushHistory } = setupLoaded();

      service.send('hello');
      frames$.next(READY);
      flushHistory([]);

      expect(sent).toHaveLength(2);
      expect(sent[1]).toEqual(sent[0]);
    });

    it('keeps a refused message until it is retried or removed', () => {
      const { service, frames$, sent, flushHistory } = setupLoaded();
      const refuse = () =>
        frames$.next({
          type: 'error',
          nonce: sent[0].nonce,
          errorKeys: [ExceptionStatusKeys.TooManyRequests],
          message: 'Too fast',
        });

      service.send('hello');
      refuse();
      frames$.next(READY);
      flushHistory([]);

      expect(sent).toHaveLength(1);
      expect(service.outbox()[0].errorKey).toBe(
        ExceptionStatusKeys.TooManyRequests,
      );

      service.retry(service.outbox()[0]);

      expect(sent).toHaveLength(2);
      expect(service.outbox()[0].errorKey).toBeNull();

      service.discard(service.outbox()[0]);

      expect(service.outbox()).toEqual([]);
    });

    it('never sends as another identity, even when it is known already', () => {
      const { service, frames$, sent, actor, flushHistory } = setupLoaded();
      const other = { ...GUEST, id: '2' };

      service.send('hello');
      actor.set(other);

      expect(service.outbox()).toEqual([]);

      frames$.next({ ...READY, actor: other });
      flushHistory([]);
      actor.set(GUEST);

      expect(sent).toHaveLength(1);
      expect(service.outbox()).toEqual([]);
    });

    it('sends what was still waiting when the page was left', () => {
      const { service, frames$, sent, flushHistory } = setup();

      TestBed.inject(OutboxService).add('channel-1', 'hello');
      frames$.next(READY);
      flushHistory([]);

      expect(sent).toHaveLength(1);
      expect(service.outbox()).toHaveLength(1);
    });

    it('never sends as another identity', () => {
      const { service, frames$, sent, actor, load, flushHistory } =
        setupLoaded();
      const other = { ...GUEST, id: '2' };

      service.send('hello');
      frames$.next({ ...READY, actor: other } as ServerFrame);
      flushHistory([]);

      expect(sent).toHaveLength(1);
      expect(service.outbox()).toEqual([]);
      expect(actor()).toEqual(other);
      expect(load).toHaveBeenCalledOnce();
    });
  });

  describe('channels', () => {
    const URL = '/api/channels/channel-2/messages';
    const emit = (event: object) =>
      ({ type: 'event', event: event as ChatEvent }) as ServerFrame;
    const inRandom = (seq: number) =>
      buildMessage(seq, {
        id: `random-${seq}`,
        channelId: RANDOM.id,
        author: { kind: 'user', id: '2', name: 'nino' },
      });

    const setupBoth = () => {
      const context = setup();

      context.frames$.next(BOTH);
      context.flushHistory(range(1, 2));
      TestBed.tick();

      return context;
    };
    const unread = (service: ChatService) =>
      service
        .channels()
        .filter(({ isUnread }) => isUnread)
        .map(({ title }) => title);

    it('names a DM after the other person and lists it last', () => {
      const { service, http, frames$ } = setup();
      const dm: Channel = {
        id: 'dm-1',
        type: 'dm',
        members: [{ kind: 'user', id: '2', name: 'nino' }, GUEST],
        isBlocked: false,
        lastSeq: 1,
        lastMessageAt: '2026-01-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
      };

      frames$.next({ ...READY, channels: [dm, ...READY.channels] });
      http.expectOne(HISTORY_URL);

      expect(
        service.channels().map(({ title, isUnread }) => [title, isUnread]),
      ).toEqual([
        ['Main', false],
        ['nino', true],
      ]);
    });

    it('lists the DM with the latest message first', () => {
      const { service, http, frames$ } = setup();
      const dm = (id: string, name: string, lastMessageAt: string | null) =>
        ({
          id,
          type: 'dm',
          members: [{ kind: 'user', id: name, name }, GUEST],
          isBlocked: false,
          lastSeq: lastMessageAt ? 1 : 0,
          lastMessageAt,
          createdAt: '2026-01-02T00:00:00.000Z',
        }) satisfies Channel;
      const titles = () => service.channels().map(({ title }) => title);

      frames$.next({
        ...READY,
        channels: [
          ...READY.channels,
          dm('dm-1', 'nino', '2026-01-05T00:00:00.000Z'),
          dm('dm-2', 'luka', '2026-01-04T00:00:00.000Z'),
          dm('dm-3', 'ana', null),
        ],
      });
      http.expectOne(HISTORY_URL);

      expect(titles()).toEqual(['Main', 'nino', 'luka', 'ana']);

      frames$.next(
        buildEvent(
          buildMessage(1, {
            channelId: 'dm-3',
            createdAt: '2026-01-06T00:00:00.000Z',
          }),
        ),
      );

      expect(titles()).toEqual(['Main', 'ana', 'nino', 'luka']);
    });

    it('switch to their own messages', () => {
      const { service, http, flushHistory, seqs } = setupBoth();

      service.open(RANDOM.id);

      expect(service.channel()?.title).toBe('Random');
      expect(seqs()).toEqual([]);
      expect(service.isLoaded()).toBe(false);

      http.expectOne(URL).flush({ messages: [inRandom(1)], hasMore: false });

      expect(service.messages()[0].id).toBe('random-1');

      service.open();
      flushHistory(range(1, 2));

      expect(service.channel()?.title).toBe('Main');
    });

    it('ignore a page that arrives after switching away', () => {
      const { service, http, frames$, flushHistory, seqs } = setup();

      frames$.next(BOTH);
      flushHistory(range(5, 6), true);
      service.loadOlder();
      const older = http.expectOne(`${HISTORY_URL}?before=5`);
      service.open(RANDOM.id);
      const random = http.expectOne(URL);

      expect(older.cancelled).toBe(true);
      expect(service.isLoadingOlder()).toBe(false);

      service.open('unknown');

      expect(random.cancelled).toBe(true);
      expect(service.channel()).toBeNull();
      expect(seqs()).toEqual([]);
    });

    it('are unread until they are opened', () => {
      const { service, http, frames$, seqs } = setupBoth();

      frames$.next(buildEvent(inRandom(1)));
      frames$.next(buildEvent(buildMessage(3)));
      TestBed.tick();

      expect(unread(service)).toEqual(['Random']);
      expect(seqs()).toEqual([1, 2, 3]);

      service.open(RANDOM.id);
      http.expectOne(URL).flush({ messages: [inRandom(1)], hasMore: false });
      TestBed.tick();

      expect(unread(service)).toEqual([]);
    });

    it('stay read after an own message', () => {
      const { service, frames$ } = setupBoth();

      frames$.next(buildEvent({ ...inRandom(1), author: GUEST }));
      TestBed.tick();

      expect(unread(service)).toEqual([]);
    });

    it('follow what an account read on another device', () => {
      const { service, http, frames$ } = setup();

      frames$.next({
        ...READY,
        actor: { kind: 'user', id: '3', name: 'nino' },
        channels: [...READY.channels, { ...RANDOM, lastSeq: 2 }],
      });
      http.expectOne(HISTORY_URL);
      http.expectOne('/api/read-positions').flush({ [RANDOM.id]: 1 });

      expect(unread(service)).toEqual(['Random']);

      frames$.next({
        type: 'event',
        event: {
          id: 'event-1',
          version: 1,
          type: 'channel.read',
          occurredAt: '2026-01-01T00:00:00.000Z',
          channelId: RANDOM.id,
          data: { seq: 2 },
        },
      });

      expect(unread(service)).toEqual([]);
    });

    it('keep their own drafts', () => {
      const { service, http, flushHistory } = setupBoth();

      service.setDraft('for everyone');
      service.open(RANDOM.id);
      http.expectOne(URL).flush({ messages: [], hasMore: false });

      expect(service.draft()).toBe('');

      service.setDraft('only here');
      service.open();
      flushHistory(range(1, 2));

      expect(service.draft()).toBe('for everyone');
    });

    it('keep their own outgoing messages', () => {
      const { service, http, frames$, sent } = setupBoth();

      service.send('hello');
      service.open(RANDOM.id);
      http.expectOne(URL).flush({ messages: [], hasMore: false });

      expect(service.outbox()).toEqual([]);

      const { nonce } = sent[0];
      frames$.next({ type: 'ack', nonce, message: buildMessage(3, { nonce }) });
      service.open();

      expect(service.outbox()).toEqual([]);
      http.expectOne(HISTORY_URL);
    });

    it('come, change and go live', () => {
      const { service, frames$ } = setupBoth();
      const names = () => service.channels().map(({ title }) => title);
      const games = {
        ...RANDOM,
        id: 'channel-3',
        name: 'Games',
        createdAt: '2026-01-03T00:00:00.000Z',
      };
      const team = {
        ...RANDOM,
        id: 'channel-4',
        name: 'Team',
        createdAt: '2026-01-02T00:00:00.000Z',
      };

      frames$.next(emit({ type: 'channel.created', data: { channel: games } }));
      frames$.next(
        emit({
          type: 'channel.updated',
          data: { channel: { ...RANDOM, name: 'Off topic' } },
        }),
      );

      expect(names()).toEqual(['Main', 'Off topic', 'Games']);

      frames$.next(emit({ type: 'channel.created', data: { channel: team } }));
      frames$.next(emit({ type: 'channel.deleted', channelId: RANDOM.id }));

      expect(names()).toEqual(['Main', 'Team', 'Games']);
    });
  });

  describe('deleted messages', () => {
    it('disappear without fetching the history again', () => {
      const { frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 3));
      frames$.next(buildDeletion(3));

      expect(seqs()).toEqual([1, 2]);

      frames$.next(buildEvent(buildMessage(4)));

      expect(seqs()).toEqual([1, 2, 4]);
    });

    it('stay away when a page that still has them arrives late', () => {
      const { frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      frames$.next(buildDeletion(2));
      flushHistory(range(1, 3));

      expect(seqs()).toEqual([1, 3]);
    });

    it('disappear after a reconnect, while new messages stay', () => {
      const { frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 5));
      frames$.next(READY);
      frames$.next(buildEvent(buildMessage(6)));
      flushHistory([buildMessage(2), buildMessage(4)]);

      expect(seqs()).toEqual([1, 2, 4, 6]);
    });

    it('can leave the channel empty', () => {
      const { service, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(1, 2), true);
      frames$.next(READY);
      flushHistory([]);

      expect(seqs()).toEqual([]);
      expect(service.hasMore()).toBe(false);
    });
  });

  describe('edited messages', () => {
    const edit = (seq: number, text: string, minute: number) =>
      buildMessage(seq, {
        content: { text },
        editedAt: `2026-01-01T00:0${minute}:00.000Z`,
      });
    const read = ({ messages }: ChatService) =>
      messages().map((message) => message.kind === 'text' && message.content);

    it('change in place, and only if they are shown', () => {
      const { service, frames$, flushHistory, seqs } = setup();

      frames$.next(READY);
      flushHistory(range(2, 3), true);
      frames$.next(buildUpdate(edit(2, 'new', 1)));
      frames$.next(buildUpdate(edit(1, 'unseen', 1)));

      expect(read(service)).toEqual([{ text: 'new' }, { text: 'text 3' }]);
      expect(seqs()).toEqual([2, 3]);
    });

    it('keep the latest text, whatever arrives last', () => {
      const { service, frames$, flushHistory } = setup();

      frames$.next(READY);
      frames$.next(buildUpdate(edit(1, 'second', 2)));
      frames$.next(buildUpdate(edit(1, 'first', 1)));
      flushHistory(range(1, 1));

      expect(read(service)).toEqual([{ text: 'second' }]);
    });

    it('show an own change as soon as it is saved', () => {
      const { service, http, frames$, flushHistory } = setup();

      frames$.next(READY);
      flushHistory(range(1, 1));
      service.edit(service.messages()[0], 'new').subscribe();

      const request = http.expectOne(`${HISTORY_URL}/message-1`);
      request.flush(edit(1, 'new', 1));

      expect(request.request.method).toBe('PATCH');
      expect(request.request.body).toEqual({ content: { text: 'new' } });
      expect(read(service)).toEqual([{ text: 'new' }]);
    });
  });

  it('deletes an own message', () => {
    const { service, http, frames$, flushHistory, seqs } = setup();

    frames$.next(READY);
    flushHistory(range(1, 2));
    service.delete(service.messages()[1]).subscribe();

    expect(seqs()).toEqual([1, 2]);

    http
      .expectOne({ method: 'DELETE', url: `${HISTORY_URL}/message-2` })
      .flush(null);

    expect(seqs()).toEqual([1]);
  });

  describe('when the server refuses the identity', () => {
    beforeEach(() => vi.useFakeTimers());

    it('checks it again and stops', () => {
      const { frames$, refused$, load } = setup();

      refused$.next();
      vi.advanceTimersByTime(1000);

      expect(load).toHaveBeenCalledOnce();
      expect(frames$.observed).toBe(false);
    });

    it('reconnects when another tab started a new session', () => {
      const { frames$, refused$, load } = setup();
      load.mockReturnValue(
        of({
          actor: GUEST,
          needsSetup: false,
          isAdmin: false,
          ban: null,
          allowsGuests: true,
        }),
      );

      refused$.next();
      vi.advanceTimersByTime(1000);

      expect(frames$.observed).toBe(true);
    });
  });
});
