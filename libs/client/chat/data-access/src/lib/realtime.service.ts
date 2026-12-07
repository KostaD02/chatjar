import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

import {
  fromEvent,
  merge,
  Observable,
  retry,
  tap,
  throwError,
  timeout,
  timer,
} from 'rxjs';

import {
  ClientFrame,
  REALTIME_CONFIG,
  ServerFrame,
  SocketCloseCodes,
} from '@chatjar/infra';

import { getRetryDelay } from './backoff';

const SILENCE_LIMIT_MS = REALTIME_CONFIG.HEARTBEAT_MS * 2.5;

@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly window = inject(DOCUMENT).defaultView as Window;

  private readonly _isConnected = signal(false);
  private socket: WebSocket | null = null;

  readonly isConnected = this._isConnected.asReadonly();

  // * Reconnects on its own and only fails when the server refuses the identity
  readonly frames$ = new Observable<ServerFrame>((subscriber) => {
    const socket = new WebSocket(this.getUrl());

    socket.onmessage = ({ data }) => subscriber.next(JSON.parse(data));
    socket.onclose = (event) => subscriber.error(event);
    this.socket = socket;

    return () => {
      socket.onmessage = null;
      socket.onclose = null;
      socket.close();
      this._isConnected.set(false);
    };
  }).pipe(
    timeout({ each: SILENCE_LIMIT_MS }),
    tap(({ type }) => {
      if (type === 'ready') {
        this._isConnected.set(true);
      }
    }),
    retry({
      resetOnSuccess: true,
      delay: (error, attempt) =>
        this.isRefused(error)
          ? throwError(() => error)
          : merge(
              timer(getRetryDelay(attempt)),
              fromEvent(this.window, 'online'),
            ),
    }),
  );

  send(frame: ClientFrame): void {
    if (this.isConnected()) {
      this.socket?.send(JSON.stringify(frame));
    }
  }

  private isRefused(error: unknown): boolean {
    return (
      error instanceof CloseEvent &&
      error.code === SocketCloseCodes.Unauthorized
    );
  }

  private getUrl(): string {
    const { origin } = this.window.location;

    return `${origin.replace(/^http/, 'ws')}${REALTIME_CONFIG.PATH}`;
  }
}
