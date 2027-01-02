import { once } from 'node:events';

import axios, { AxiosResponse } from 'axios';
import { WebSocket } from 'ws';

import { ServerFrame, SocketCloseCodes } from '@chatjar/infra';

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('Server', () => {
  it('answers unknown endpoints with an error key', async () => {
    const { status, data } = await axios.get('/api/nope', {
      validateStatus: () => true,
    });

    expect(status).toBe(404);
    expect(data.errorKeys).toEqual(['errors.common.endpoint_not_found']);
  });

  it('documents every route', async () => {
    const { data } = await axios.get('/api/swagger/json');
    const routes = Object.entries<Record<string, { summary?: string }>>(
      data.paths,
    ).flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, { summary }]) => ({
        route: `${method} ${path}`,
        summary,
      })),
    );

    expect(routes.length).toBeGreaterThan(0);
    expect(routes.filter(({ summary }) => !summary)).toEqual([]);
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

    expect(left.data).toEqual({
      actor: null,
      needsSetup: false,
      isAdmin: false,
      ban: null,
      allowsGuests: true,
    });
  });

  it('signs up, changes the password and ends the other session', async () => {
    const username = `e2e_${Date.now()}`;
    const password = 'correct horse';
    const newPassword = 'another horse';
    const getHeaders = ({ headers }: AxiosResponse) => ({
      cookie: headers['set-cookie']
        ?.map((cookie) => cookie.split(';')[0])
        .join('; '),
    });

    const signedUp = await axios.post('/api/identity/sign-up', {
      username,
      password,
    });
    const signedIn = await axios.post('/api/identity/sign-in', {
      username: username.toUpperCase(),
      password,
    });

    expect(signedUp.data.actor).toMatchObject({ kind: 'user', name: username });
    expect(signedIn.data).toEqual(signedUp.data);

    await axios.put(
      '/api/identity/password',
      { currentPassword: password, newPassword },
      { headers: getHeaders(signedIn) },
    );
    const [ended, kept] = await Promise.all(
      [signedUp, signedIn].map((response) =>
        axios.get('/api/identity', { headers: getHeaders(response) }),
      ),
    );

    expect(ended.data.actor).toBeNull();
    expect(kept.data).toEqual(signedIn.data);
  });

  it('stores images of users and refuses those of guests', async () => {
    const image = Buffer.from(PIXEL, 'base64');
    const getCookie = ({ headers }: AxiosResponse) =>
      headers['set-cookie']?.map((cookie) => cookie.split(';')[0]).join('; ');
    const upload = (path: string, cookie: string | undefined) => {
      const form = new FormData();
      form.append('image', new Blob([image]), 'pixel.png');
      form.append('text', 'one pixel');

      return axios.post(`${path}/image`, form, {
        headers: { cookie },
        validateStatus: () => true,
      });
    };

    const guest = getCookie(await axios.post('/api/identity/guest'));
    const user = getCookie(
      await axios.post('/api/identity/sign-up', {
        username: `e2e_i${Date.now()}`,
        password: 'correct horse',
      }),
    );
    const channels = await axios.get('/api/channels', {
      headers: { cookie: user },
    });
    const path = `/api/channels/${channels.data[0].id}/messages`;

    const refused = await upload(path, guest);
    const sent = await upload(path, user);
    const stored = await axios.get(`${path}/${sent.data.id}/image`, {
      headers: { cookie: guest },
      responseType: 'arraybuffer',
    });

    expect(refused.data.errorKeys).toEqual([
      'errors.messages.images_need_account',
    ]);
    expect(sent.data).toMatchObject({
      kind: 'image',
      content: { text: 'one pixel', type: 'image/png', width: 1, height: 1 },
    });
    expect(stored.headers['content-type']).toBe('image/png');
    expect(Buffer.from(stored.data)).toEqual(image);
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

    const path = `/api/channels/${channelId}/messages/${message.id}`;
    const edited = await axios.patch(
      path,
      { content: { text: 'hello again' } },
      { headers },
    );
    const deleted = await axios.delete(path, { headers });
    const events = await vi.waitFor(() => {
      const received = frames.flatMap((frame) =>
        frame.type === 'event' ? [frame.event] : [],
      );
      expect(received.at(-1)?.type).toBe('message.deleted');
      return received;
    });

    expect(edited.data).toMatchObject({
      id: message.id,
      content: { text: 'hello again' },
      editedAt: expect.any(String),
    });
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'message.updated',
        data: { message: edited.data },
      }),
    );
    expect(deleted.status).toBe(204);

    const closed = once(socket, 'close');
    await axios.delete('/api/identity', { headers });

    expect((await closed)[0]).toBe(SocketCloseCodes.Unauthorized);
  });
});
