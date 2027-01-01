import { parseMessage, TextMessage, UnparsedMessage } from './message';

const TEXT: TextMessage = {
  id: 'message-1',
  channelId: 'channel-1',
  seq: 1,
  kind: 'text',
  author: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  content: { text: 'hello' },
  nonce: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  editedAt: null,
};

describe('parseMessage', () => {
  it('returns a text message unchanged', () => {
    expect(parseMessage(TEXT)).toBe(TEXT);
  });

  it.each<[string, Partial<UnparsedMessage>]>([
    ['an unknown kind', { kind: 'hologram', content: { url: '/h' } }],
    ['a kind without content', { kind: 'image', content: undefined }],
    ['text without its content', { kind: 'text', content: null }],
  ])('turns %s into an unsupported message', (_, changes) => {
    const { content, ...base } = TEXT;

    expect(content).toBeDefined();
    expect(parseMessage({ ...TEXT, ...changes })).toEqual({
      ...base,
      kind: 'unsupported',
      originalKind: changes.kind,
    });
  });
});
