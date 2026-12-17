import { createServer, IncomingMessage, RequestListener } from 'node:http';
import { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';

import { EnvironmentService } from '@chatjar/server/infra/core';

import { AddressPolicy } from './address-policy.service';
import { WebhookSender } from './webhook-sender.service';

const EVENT = {
  secret: 'whsec_c2VjcmV0',
  eventId: 'event-1',
  body: '{"a":"ა"}',
};

const setup = async (listener: RequestListener, allowedHosts = 'localhost') => {
  const server = createServer(listener);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });

  const sender = new WebhookSender(
    new AddressPolicy({
      get: () => allowedHosts,
    } as unknown as EnvironmentService),
  );
  const url = `http://localhost:${(server.address() as AddressInfo).port}/hook`;

  return { send: () => sender.send({ ...EVENT, url }), url, sender };
};

describe('WebhookSender', () => {
  it('posts the signed body', async () => {
    const received: { request: IncomingMessage; body: string }[] = [];
    const { send } = await setup(async (request, response) => {
      received.push({ request, body: await text(request) });
      response.writeHead(204).end();
    });

    expect(await send()).toBeNull();
    expect(received).toHaveLength(1);
    expect(received[0].body).toBe(EVENT.body);
    expect(received[0].request).toMatchObject({ method: 'POST', url: '/hook' });
    expect(received[0].request.headers).toMatchObject({
      'content-type': 'application/json',
      'webhook-id': 'event-1',
      'webhook-signature': expect.stringMatching(/^v1,/),
    });
  });

  it('reports a refused event and never follows redirects', async () => {
    const paths: (string | undefined)[] = [];
    const { send } = await setup((request, response) => {
      paths.push(request.url);
      response.writeHead(302, { location: '/elsewhere' }).end();
    });

    expect(await send()).toEqual({ reason: 'status', statusCode: 302 });
    expect(paths).toEqual(['/hook']);
  });

  it('never connects to a private address', async () => {
    const listener = vi.fn();
    const { send, sender } = await setup(listener, '');
    const failure = { reason: 'private_address', statusCode: null };

    expect(await send()).toEqual(failure);
    expect(await sender.send({ ...EVENT, url: 'http://127.0.0.1/' })).toEqual(
      failure,
    );
    expect(listener).not.toHaveBeenCalled();
  });

  it('gives up on a receiver that never answers', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() =>
      AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')),
    );
    const { send } = await setup(() => undefined);

    expect(await send()).toEqual({ reason: 'timeout', statusCode: null });
    vi.restoreAllMocks();
  });

  it('reports a receiver that is down', async () => {
    const { sender } = await setup(() => undefined);

    expect(
      await sender.send({ ...EVENT, url: 'http://localhost:1/hook' }),
    ).toEqual({ reason: 'unreachable', statusCode: null });
  });
});
