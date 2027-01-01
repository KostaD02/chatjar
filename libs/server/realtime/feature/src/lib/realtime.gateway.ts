import { IncomingMessage, Server } from 'node:http';
import { Duplex } from 'node:stream';

import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import {
  auditTime,
  exhaustMap,
  interval,
  merge,
  Subject,
  takeUntil,
  tap,
} from 'rxjs';
import { WebSocket, WebSocketServer } from 'ws';

import {
  ActorRef,
  ApiScope,
  ChatEvent,
  EVENT_SCOPES,
  REALTIME_CONFIG,
  ServerFrame,
  SocketCloseCodes,
} from '@chatjar/infra';

import { isSameOrigin } from '@chatjar/server/infra/core';

import { ChannelService } from '@chatjar/server/channels/feature';
import { ActorService, ActorSession } from '@chatjar/server/identity/feature';
import {
  Audience,
  PRESENCE_INTERVAL_MS,
  PresenceService,
  RealtimeBus,
  RealtimeSignal,
} from '@chatjar/server/realtime/data-access';

import { FrameHandler } from './frame-handler.service';
import { CloseCodes, GATEWAY_CONFIG } from './realtime.constants';

interface Connection {
  socket: WebSocket;
  request: IncomingMessage;
  session: ActorSession;
  isAlive: boolean;
  online: number | null;
  pendingFrames: number;
  queue: Promise<void>;
}

@Injectable()
export class RealtimeGateway
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly connections = new Set<Connection>();
  private readonly connected$ = new Subject<void>();
  private readonly shutdown$ = new Subject<void>();
  private readonly server = new WebSocketServer({
    noServer: true,
    maxPayload: GATEWAY_CONFIG.MAX_FRAME_BYTES,
  });

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly actorService: ActorService,
    private readonly channelService: ChannelService,
    private readonly frameHandler: FrameHandler,
    private readonly presenceService: PresenceService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  onApplicationBootstrap(): void {
    const httpServer: Server = this.adapterHost.httpAdapter.getHttpServer();

    httpServer.on('upgrade', (request, socket, head) =>
      this.handleUpgrade(request, socket, head),
    );

    this.realtimeBus.signals$
      .pipe(
        tap((signal) => this.handleSignal(signal)),
        takeUntil(this.shutdown$),
      )
      .subscribe();

    interval(REALTIME_CONFIG.HEARTBEAT_MS)
      .pipe(
        tap(() => this.checkConnections()),
        takeUntil(this.shutdown$),
      )
      .subscribe();

    interval(GATEWAY_CONFIG.SESSION_CHECK_MS)
      .pipe(
        exhaustMap(() => this.checkSessions([...this.connections])),
        takeUntil(this.shutdown$),
      )
      .subscribe();

    merge(
      interval(PRESENCE_INTERVAL_MS),
      this.connected$.pipe(auditTime(GATEWAY_CONFIG.PRESENCE_DELAY_MS)),
    )
      .pipe(
        exhaustMap(() => this.updatePresence()),
        takeUntil(this.shutdown$),
      )
      .subscribe();
  }

  beforeApplicationShutdown(): void {
    this.shutdown$.next();
    this.server.clients.forEach((socket) => socket.terminate());
  }

  private handleUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void {
    const { origin, host } = request.headers;

    if (request.url?.split('?')[0] !== REALTIME_CONFIG.PATH) {
      this.refuseUpgrade(socket, '404 Not Found');
      return;
    }

    if (!isSameOrigin({ origin, host })) {
      this.refuseUpgrade(socket, '403 Forbidden');
      return;
    }

    this.server.handleUpgrade(request, socket, head, (client) =>
      this.connect(client, request),
    );
  }

  private refuseUpgrade(socket: Duplex, status: string): void {
    socket.on('error', () => socket.destroy());
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
  }

  private async connect(
    socket: WebSocket,
    request: IncomingMessage,
  ): Promise<void> {
    socket.on('error', (error) => this.logger.debug(error.message));
    // * Frames sent before the session is known would be lost
    socket.pause();

    try {
      const session = await this.actorService.resolve(request);

      // * Browsers hide a refused upgrade's status, but they do expose close codes
      if (!session) {
        socket.close(SocketCloseCodes.Unauthorized);
        return;
      }

      if (this.isOverSocketLimit(session.actor)) {
        socket.close(CloseCodes.TryAgainLater);
        return;
      }

      const canList = this.hasScope(session, 'channels:read');
      const channels = canList ? await this.channelService.list(session) : [];

      this.register(socket, request, session);
      this.send(socket, { type: 'ready', actor: session.actor, channels });
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : error);
      socket.close(CloseCodes.InternalError);
    } finally {
      socket.resume();
    }
  }

  private register(
    socket: WebSocket,
    request: IncomingMessage,
    session: ActorSession,
  ): void {
    const connection: Connection = {
      socket,
      request,
      session,
      isAlive: true,
      online: null,
      pendingFrames: 0,
      queue: Promise.resolve(),
    };

    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }

    this.connections.add(connection);
    this.connected$.next();
    socket.on('close', () => this.connections.delete(connection));
    socket.on('pong', () => (connection.isAlive = true));
    socket.on('message', (data) => this.receive(connection, data.toString()));
  }

  private receive(connection: Connection, data: string): void {
    const { socket } = connection;

    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }

    if (connection.pendingFrames >= GATEWAY_CONFIG.MAX_PENDING_FRAMES) {
      socket.close(CloseCodes.PolicyViolation);
      return;
    }

    connection.pendingFrames++;
    connection.queue = connection.queue.then(async () => {
      this.send(
        socket,
        await this.frameHandler.handle(connection.session, data),
      );
      connection.pendingFrames--;
    });
  }

  private handleSignal(signal: RealtimeSignal): void {
    switch (signal.type) {
      case 'event':
        this.broadcast(signal.event, signal.audience, !!signal.isInverted);
        break;
      case 'disconnect':
        this.disconnect(signal.ids);
        break;
      case 'refresh':
        this.refresh(signal.ids);
        break;
    }
  }

  private broadcast(
    event: ChatEvent,
    audience: Audience | null,
    isInverted: boolean,
  ): void {
    const frame: ServerFrame = { type: 'event', event };
    const payload = JSON.stringify(frame);
    const scope = EVENT_SCOPES[event.type];

    this.connections.forEach(({ socket, session }) => {
      const isInAudience = this.belongsTo(audience, session);
      const isAddressed = isInverted ? !isInAudience : isInAudience;

      if (isAddressed && this.hasScope(session, scope)) {
        this.sendRaw(socket, payload);
      }
    });
  }

  private hasScope({ bot }: ActorSession, scope: ApiScope): boolean {
    return !bot || bot.scopes.includes(scope);
  }

  private belongsTo(
    audience: Audience | null,
    { actor, isAdmin }: ActorSession,
  ): boolean {
    return (
      !audience ||
      audience.actorIds.includes(actor.id) ||
      (isAdmin && audience.includesAdmins)
    );
  }

  private disconnect(ids: string[]): void {
    this.connections.forEach(({ socket, session }) => {
      const { id, actor, bot } = session;

      if (
        [id, actor.id, bot?.ownerId].some((own) => own && ids.includes(own))
      ) {
        socket.close(SocketCloseCodes.Unauthorized);
      }
    });
  }

  private refresh(actorIds: string[]): void {
    this.checkSessions(
      [...this.connections].filter(({ session }) =>
        actorIds.includes(session.actor.id),
      ),
    );
  }

  private checkConnections(): void {
    this.connections.forEach((connection) => {
      if (!connection.isAlive) {
        connection.socket.terminate();
        return;
      }

      connection.isAlive = false;
      connection.socket.ping();
      this.send(connection.socket, { type: 'heartbeat' });
    });
  }

  private async checkSessions(connections: Connection[]): Promise<void> {
    try {
      for (const connection of connections) {
        const session = await this.actorService.resolve(connection.request);

        if (session) {
          connection.session = session;
        } else {
          connection.socket.close(SocketCloseCodes.Unauthorized);
        }
      }
    } catch (error) {
      this.logger.error(error);
    }
  }

  private async updatePresence(): Promise<void> {
    const actorIds = [...this.connections]
      .filter(({ session }) => session.actor.kind !== 'bot')
      .map(({ session }) => session.actor.id);

    try {
      const online = await this.presenceService.update([...new Set(actorIds)]);

      this.connections.forEach((connection) => {
        if (connection.online !== online) {
          connection.online = online;
          this.send(connection.socket, { type: 'presence', online });
        }
      });
    } catch (error) {
      this.logger.error(error);
    }
  }

  private isOverSocketLimit({ id }: ActorRef): boolean {
    const open = [...this.connections].filter(
      ({ session }) => session.actor.id === id,
    );

    return open.length >= GATEWAY_CONFIG.MAX_SOCKETS_PER_ACTOR;
  }

  private send(socket: WebSocket, frame: ServerFrame): void {
    this.sendRaw(socket, JSON.stringify(frame));
  }

  private sendRaw(socket: WebSocket, payload: string): void {
    if (socket.readyState !== WebSocket.OPEN) {
      return;
    }

    // * A client that stops reading would grow this buffer without limit
    if (socket.bufferedAmount > GATEWAY_CONFIG.MAX_BUFFERED_BYTES) {
      socket.terminate();
      return;
    }

    socket.send(payload);
  }
}
