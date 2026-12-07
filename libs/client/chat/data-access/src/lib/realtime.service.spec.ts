import { TestBed } from '@angular/core/testing';

import { REALTIME_CONFIG, ServerFrame, SocketCloseCodes } from '@chatjar/infra';

import { RealtimeService } from './realtime.service';

const READY = { type: 'ready' } as ServerFrame;
const HEARTBEAT: ServerFrame = { type: 'heartbeat' };

class FakeSocket {
  static instances: FakeSocket[] = [];

  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  readonly send = vi.fn();
  readonly close = vi.fn();

  constructor(readonly url: string) {
    FakeSocket.instances.push(this);
  }

  receive(frame: ServerFrame): void {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }

  drop(code = 1006): void {
    this.onclose?.(new CloseEvent('close', { code }));
  }
}

const setup = () => {
  const service = TestBed.inject(RealtimeService);
  const frames: ServerFrame[] = [];
  const failed = vi.fn();
  const subscription = service.frames$.subscribe({
    next: (frame) => frames.push(frame),
    error: failed,
  });
  const sockets = FakeSocket.instances;

  return { service, frames, failed, subscription, sockets };
};

describe('RealtimeService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
    vi.spyOn(Math, 'random').mockReturnValue(1);
    FakeSocket.instances = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('connects to the same host and passes frames on', () => {
    const { service, frames, sockets } = setup();

    expect(sockets[0].url).toBe(
      `ws://${window.location.host}${REALTIME_CONFIG.PATH}`,
    );
    expect(service.isConnected()).toBe(false);

    sockets[0].receive(READY);

    expect(frames).toEqual([READY]);
    expect(service.isConnected()).toBe(true);
  });

  it('sends only while connected', () => {
    const { service, sockets } = setup();
    const frame = { type: 'message.send' } as Parameters<
      RealtimeService['send']
    >[0];

    service.send(frame);
    sockets[0].receive(READY);
    service.send(frame);

    expect(sockets[0].send).toHaveBeenCalledTimes(1);
    expect(sockets[0].send).toHaveBeenCalledWith(JSON.stringify(frame));
  });

  it('reconnects with a growing delay that resets once connected', () => {
    const { service, sockets } = setup();

    sockets[0].receive(READY);
    sockets[0].drop();

    expect(service.isConnected()).toBe(false);

    vi.advanceTimersByTime(1000);
    sockets[1].drop();
    vi.advanceTimersByTime(1000);

    expect(sockets).toHaveLength(2);

    vi.advanceTimersByTime(1000);
    sockets[2].receive(READY);
    sockets[2].drop();
    vi.advanceTimersByTime(1000);

    expect(sockets).toHaveLength(4);
  });

  it('reconnects as soon as the browser is back online', () => {
    const { sockets } = setup();

    sockets[0].drop();
    window.dispatchEvent(new Event('online'));

    expect(sockets).toHaveLength(2);
  });

  it('replaces a connection that went silent', () => {
    const { sockets } = setup();

    sockets[0].receive(READY);
    vi.advanceTimersByTime(REALTIME_CONFIG.HEARTBEAT_MS * 2);
    sockets[0].receive(HEARTBEAT);
    vi.advanceTimersByTime(REALTIME_CONFIG.HEARTBEAT_MS * 2);

    expect(sockets[0].close).not.toHaveBeenCalled();

    vi.advanceTimersByTime(REALTIME_CONFIG.HEARTBEAT_MS);

    expect(sockets[0].close).toHaveBeenCalledTimes(1);
    expect(sockets).toHaveLength(2);
  });

  it('gives up when the server refuses the identity', () => {
    const { failed, sockets } = setup();

    sockets[0].drop(SocketCloseCodes.Unauthorized);
    vi.advanceTimersByTime(60_000);

    expect(failed).toHaveBeenCalledTimes(1);
    expect(sockets).toHaveLength(1);
  });

  it('closes the socket when nobody listens', () => {
    const { service, subscription, sockets } = setup();

    sockets[0].receive(READY);
    subscription.unsubscribe();

    expect(sockets[0].close).toHaveBeenCalledTimes(1);
    expect(service.isConnected()).toBe(false);
  });
});
