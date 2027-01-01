import { once } from 'node:events';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { Subject } from 'rxjs';
import { ClientOptions, WebSocket } from 'ws';

import {
  ActorRef,
  REALTIME_CONFIG,
  ServerFrame,
  SocketCloseCodes,
} from '@chatjar/infra';

import { ChannelService } from '@chatjar/server/channels/feature';
import { ActorService } from '@chatjar/server/identity/feature';
import {
  PRESENCE_INTERVAL_MS,
  PresenceService,
  RealtimeBus,
  RealtimeSignal,
} from '@chatjar/server/realtime/data-access';

import { FrameHandler } from './frame-handler.service';
import { CloseCodes, GATEWAY_CONFIG } from './realtime.constants';
import { RealtimeGateway } from './realtime.gateway';

const GUEST: ActorRef = {
  kind: 'guest',
  id: 'guest-1',
  name: 'quiet-otter-4821',
};

const SESSION = { id: 'session-1', actor: GUEST };

const EVENT = { id: 'event-1', type: 'message.created' };

describe('RealtimeGateway', () => {
  let tick: () => void;
  let app: INestApplication;
  let baseUrl: string;

  const signals$ = new Subject<RealtimeSignal>();
  const actorService = { resolve: vi.fn() };
  const frameHandler = { handle: vi.fn() };
  const presenceService = { update: vi.fn() };

  const open = (path = '/api/ws', options: ClientOptions = {}) => {
    const socket = new WebSocket(`${baseUrl}${path}`, options);
    const frames: ServerFrame[] = [];

    socket.on('error', () => undefined);
    socket.on('message', (data) => frames.push(JSON.parse(data.toString())));

    return { socket, frames };
  };

  const openReady = async (options?: ClientOptions) => {
    const connection = open('/api/ws', options);

    await vi.waitFor(() => expect(connection.frames).toHaveLength(1));

    return connection;
  };

  const closeCode = async (socket: WebSocket): Promise<number> =>
    (await once(socket, 'close'))[0];

  beforeEach(async () => {
    actorService.resolve.mockReset().mockResolvedValue(SESSION);
    frameHandler.handle.mockReset();
    presenceService.update
      .mockReset()
      .mockReturnValue(new Promise(() => undefined));

    const module = await Test.createTestingModule({
      providers: [
        RealtimeGateway,
        { provide: ActorService, useValue: actorService },
        { provide: ChannelService, useValue: { list: async () => [] } },
        { provide: FrameHandler, useValue: frameHandler },
        { provide: PresenceService, useValue: presenceService },
        { provide: RealtimeBus, useValue: { signals$ } },
      ],
    }).compile();

    app = module.createNestApplication({ logger: false });
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await app.init();
    tick = () => vi.advanceTimersByTime(REALTIME_CONFIG.HEARTBEAT_MS);
    await app.listen(0, '127.0.0.1');
    baseUrl = (await app.getUrl()).replace('http', 'ws');
  });

  afterEach(async () => {
    await app.close();
    vi.useRealTimers();
  });

  it('greets an actor and passes events on', async () => {
    const { frames } = await openReady();

    signals$.next({
      type: 'event',
      event: EVENT,
      audience: null,
    } as RealtimeSignal);
    await vi.waitFor(() => expect(frames).toHaveLength(2));

    expect(frames).toEqual([
      { type: 'ready', actor: GUEST, channels: [] },
      { type: 'event', event: EVENT },
    ]);
  });

  it('sends an event only to its audience', async () => {
    const member = await openReady();
    actorService.resolve.mockResolvedValue({
      id: 'session-2',
      actor: { ...GUEST, id: 'guest-2' },
    });
    const stranger = await openReady();
    actorService.resolve.mockResolvedValue({
      id: 'session-3',
      actor: { ...GUEST, id: 'admin-1' },
      isAdmin: true,
    });
    const admin = await openReady();
    const emit = (includesAdmins: boolean) =>
      signals$.next({
        type: 'event',
        event: EVENT,
        audience: { actorIds: [GUEST.id], includesAdmins },
      } as RealtimeSignal);

    emit(true);
    emit(false);
    await vi.waitFor(() => expect(member.frames).toHaveLength(3));
    await vi.waitFor(() => expect(admin.frames).toHaveLength(2));

    expect(stranger.frames).toHaveLength(1);

    signals$.next({
      type: 'event',
      event: EVENT,
      audience: { actorIds: [GUEST.id], includesAdmins: true },
      isInverted: true,
    } as RealtimeSignal);
    await vi.waitFor(() => expect(stranger.frames).toHaveLength(2));

    expect(member.frames).toHaveLength(3);
    expect(admin.frames).toHaveLength(2);
  });

  it('sends a bot only what its key allows', async () => {
    actorService.resolve.mockResolvedValue({
      id: 'bot-1',
      actor: { kind: 'bot', id: 'bot-1', name: 'echo_bot' },
      isAdmin: false,
      bot: { ownerId: 'user-1', scopes: ['messages:read'] },
    });
    const { socket, frames } = await openReady();
    const emit = (type: string) =>
      signals$.next({
        type: 'event',
        event: { id: type, type },
        audience: null,
      } as RealtimeSignal);

    emit('channel.created');
    emit('message.created');
    await vi.waitFor(() => expect(frames).toHaveLength(2));

    expect(frames[1]).toMatchObject({ event: { type: 'message.created' } });

    signals$.next({ type: 'disconnect', ids: ['user-1'] });

    expect(await closeCode(socket)).toBe(SocketCloseCodes.Unauthorized);
  });

  it('follows a change of what a bot may do', async () => {
    const bot = {
      id: 'bot-1',
      actor: { kind: 'bot', id: 'bot-1', name: 'echo_bot' },
      isAdmin: false,
      bot: { ownerId: 'user-1', scopes: ['messages:write'] },
    };
    const changed = {
      ...bot,
      bot: { ...bot.bot, scopes: ['messages:read'] },
    };
    actorService.resolve.mockResolvedValue(bot);
    frameHandler.handle.mockResolvedValue({ type: 'ack', nonce: 'frame' });
    const { socket, frames } = await openReady();

    actorService.resolve.mockClear().mockResolvedValue(changed);
    signals$.next({ type: 'refresh', ids: ['bot-1'] });
    await vi.waitFor(() => expect(actorService.resolve).toHaveBeenCalledOnce());
    signals$.next({
      type: 'event',
      event: EVENT,
      audience: null,
    } as RealtimeSignal);
    await vi.waitFor(() => expect(frames).toHaveLength(2));

    socket.send('frame');

    await vi.waitFor(() =>
      expect(frameHandler.handle).toHaveBeenCalledWith(changed, 'frame'),
    );
  });

  it('answers frames in the order they were sent', async () => {
    const { socket, frames } = await openReady();
    const delays: Record<string, number> = { slow: 30, fast: 0 };
    frameHandler.handle.mockImplementation(async (_, data: string) => {
      await new Promise((resolve) => setTimeout(resolve, delays[data]));
      return { type: 'ack', nonce: data };
    });

    socket.send('slow');
    socket.send('fast');
    await vi.waitFor(() => expect(frames).toHaveLength(3));

    expect(frames.slice(1)).toEqual([
      { type: 'ack', nonce: 'slow' },
      { type: 'ack', nonce: 'fast' },
    ]);
  });

  it('closes the sockets of an ended session only', async () => {
    const ended = await openReady();
    actorService.resolve.mockResolvedValue({ ...SESSION, id: 'session-2' });
    const other = await openReady();

    signals$.next({ type: 'disconnect', ids: ['session-1'] });

    expect(await closeCode(ended.socket)).toBe(SocketCloseCodes.Unauthorized);
    expect(other.socket.readyState).toBe(WebSocket.OPEN);
  });

  it('closes every session of a banned actor', async () => {
    const first = await openReady();
    actorService.resolve.mockResolvedValue({ ...SESSION, id: 'session-2' });
    const second = await openReady();
    const closed = [first, second].map(({ socket }) => closeCode(socket));

    signals$.next({ type: 'disconnect', ids: [GUEST.id] });

    expect(await Promise.all(closed)).toEqual([
      SocketCloseCodes.Unauthorized,
      SocketCloseCodes.Unauthorized,
    ]);
  });

  it('closes a socket whose session ended without a signal', async () => {
    const { socket } = await openReady();
    const closed = closeCode(socket);
    const passMinute = async () => {
      for (let i = 0; i < 2; i++) {
        tick();
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    };

    actorService.resolve.mockRejectedValueOnce(new Error('offline'));
    await passMinute();

    expect(socket.readyState).toBe(WebSocket.OPEN);

    actorService.resolve.mockResolvedValue(null);
    await passMinute();

    expect(await closed).toBe(SocketCloseCodes.Unauthorized);
  });

  it('answers frames that arrive before the session is known', async () => {
    actorService.resolve.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return SESSION;
    });
    frameHandler.handle.mockImplementation(async (_, data: string) => ({
      type: 'ack',
      nonce: data,
    }));
    const { socket, frames } = open();

    socket.on('open', () => socket.send('early'));
    await vi.waitFor(() => expect(frames).toHaveLength(2));

    expect(frames.map(({ type }) => type)).toEqual(['ready', 'ack']);
  });

  it('closes a socket without an actor', async () => {
    actorService.resolve.mockResolvedValue(null);

    expect(await closeCode(open().socket)).toBe(SocketCloseCodes.Unauthorized);
  });

  it('asks the client to retry when the actor lookup fails', async () => {
    actorService.resolve.mockRejectedValue(new Error('offline'));

    expect(await closeCode(open().socket)).toBe(CloseCodes.InternalError);
  });

  it('drops a client that stops answering pings', async () => {
    const healthy = await openReady();
    const dead = await openReady({ autoPong: false });
    const pinged = once(healthy.socket, 'ping');

    tick();
    await pinged;
    await vi.waitFor(() => expect(dead.frames).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 50));
    tick();
    await once(dead.socket, 'close');

    expect(healthy.socket.readyState).toBe(WebSocket.OPEN);
    expect(healthy.frames[1]).toEqual({ type: 'heartbeat' });
  });

  it('tells everyone when the number of people online changes', async () => {
    const guest = await openReady();
    await openReady();
    actorService.resolve.mockResolvedValue({
      id: 'bot-1',
      actor: { kind: 'bot', id: 'bot-1', name: 'echo_bot' },
      bot: { ownerId: 'user-1', scopes: [] },
    });
    await openReady();
    const update = async (online: number) => {
      presenceService.update.mockResolvedValue(online);
      vi.advanceTimersByTime(PRESENCE_INTERVAL_MS);
      await new Promise((resolve) => setTimeout(resolve, 50));
    };

    await update(4);
    await update(4);
    await update(5);

    expect(presenceService.update).toHaveBeenCalledWith([GUEST.id]);
    expect(guest.frames.slice(1)).toEqual([
      { type: 'presence', online: 4 },
      { type: 'presence', online: 5 },
    ]);
  });

  it('keeps counting after a failed update', async () => {
    const { frames } = await openReady();
    presenceService.update.mockRejectedValueOnce(new Error('offline'));
    presenceService.update.mockResolvedValue(1);

    vi.advanceTimersByTime(GATEWAY_CONFIG.PRESENCE_DELAY_MS);
    await new Promise((resolve) => setTimeout(resolve, 50));
    vi.advanceTimersByTime(PRESENCE_INTERVAL_MS);
    await vi.waitFor(() => expect(frames).toHaveLength(2));

    expect(frames[1]).toEqual({ type: 'presence', online: 1 });
  });

  it('limits how many sockets an actor can open', async () => {
    for (let i = 0; i < GATEWAY_CONFIG.MAX_SOCKETS_PER_ACTOR; i++) {
      await openReady();
    }

    expect(await closeCode(open().socket)).toBe(CloseCodes.TryAgainLater);
  });

  it('closes a socket that floods the server', async () => {
    const { socket } = await openReady();
    frameHandler.handle.mockReturnValue(new Promise(() => undefined));

    for (let i = 0; i <= GATEWAY_CONFIG.MAX_PENDING_FRAMES; i++) {
      socket.send('{}');
    }

    expect(await closeCode(socket)).toBe(CloseCodes.PolicyViolation);
  });

  it.each([
    ['another site', '/api/ws', 'https://evil.example', 403],
    ['an unknown path', '/api/nope', undefined, 404],
  ])('refuses an upgrade from %s', async (_, path, origin, status) => {
    const { socket } = open(path, { origin });

    const [, response] = await once(socket, 'unexpected-response');

    expect(response.statusCode).toBe(status);
  });
});
