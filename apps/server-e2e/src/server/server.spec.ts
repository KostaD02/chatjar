import { once } from 'node:events';

import axios from 'axios';
import { WebSocket } from 'ws';

import { ServerFrame, SocketCloseCodes } from '@chatjar/infra';

describe('Server', () => {
  it('answers unknown endpoints with an error key', async () => {
    const { status, data } = await axios.get('/api/nope', {
      validateStatus: () => true,
    });

    expect(status).toBe(404);
    expect(data.errorKeys).toEqual(['errors.common.endpoint_not_found']);
  });

  it('creates, resumes and deletes a guest', async () => {
    const joined = await axios.post('/api/identity/guest');
    const [cookie] = joined.headers['set-cookie']?.[0].split(';') ?? [];
    const headers = { cookie };

    expect(joined.data.actor.kind).toBe('guest');

    const resumed = await axios.get('/api/identity', { headers });

    expect(resumed.data).toEqual(joined.data);

    await axios.delete('/api/identity', { headers });
    const left = await axios.get('/api/identity', { headers });

    expect(left.data).toEqual({ actor: null });
  });

  it('delivers a message over the socket and keeps it in the history', async () => {
    const joined = await axios.post('/api/identity/guest');
    const [cookie] = joined.headers['set-cookie']?.[0].split(';') ?? [];
    const headers = { cookie };
    const url = `${axios.defaults.baseURL?.replace('http', 'ws')}/api/ws`;
    const socket = new WebSocket(url, { headers });
    const frames: ServerFrame[] = [];
    const receive = <T extends ServerFrame['type']>(type: T) =>
      vi.waitFor(() => {
        const frame = frames.find((frame) => frame.type === type);
        expect(frame).toBeDefined();
        return frame as Extract<ServerFrame, { type: T }>;
      });

    socket.on('message', (data) => frames.push(JSON.parse(data.toString())));

    const { channels } = await receive('ready');
    const channelId = channels[0].id;

    socket.send(
      JSON.stringify({
        type: 'message.send',
        channelId,
        nonce: 'nonce-1',
        message: { kind: 'text', content: { text: 'hello' } },
      }),
    );

    const { message } = await receive('ack');
    const history = await axios.get(`/api/channels/${channelId}/messages`, {
      headers,
    });

    expect(message.author).toEqual(joined.data.actor);
    expect(history.data.messages).toContainEqual(message);

    const closed = once(socket, 'close');
    await axios.delete('/api/identity', { headers });

    expect((await closed)[0]).toBe(SocketCloseCodes.Unauthorized);
  });
});
