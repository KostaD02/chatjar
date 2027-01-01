import { ActorRef } from './actor';

export type MessageKind = 'text' | 'image' | 'video' | 'file';

interface MessageBase<K extends string> {
  id: string;
  channelId: string;
  seq: number;
  kind: K;
  author: ActorRef;
  nonce: string | null;
  createdAt: string;
  editedAt: string | null;
}

export interface TextMessage extends MessageBase<'text'> {
  content: { text: string };
}

export interface UnsupportedMessage extends MessageBase<'unsupported'> {
  originalKind: string;
}

export type Message = TextMessage;
export type MessageDraft = Pick<Message, 'kind' | 'content'>;
export type MessageUpdate = Pick<TextMessage, 'content'>;
export type ReceivedMessage = Message | UnsupportedMessage;

export interface UnparsedMessage extends MessageBase<string> {
  content?: unknown;
}

export interface MessagePage<T extends UnparsedMessage = Message> {
  messages: T[];
  hasMore: boolean;
}

export const MESSAGE_LIMITS = {
  TEXT_LENGTH: 2000,
  NONCE_LENGTH: 64,
} as const;

function isTextMessage(message: UnparsedMessage): message is TextMessage {
  const content = message.content as Partial<TextMessage['content']> | null;

  return message.kind === 'text' && typeof content?.text === 'string';
}

export function parseMessage(message: UnparsedMessage): ReceivedMessage {
  if (isTextMessage(message)) {
    return message;
  }

  const { id, channelId, seq, kind, author, nonce, createdAt, editedAt } =
    message;

  return {
    id,
    channelId,
    seq,
    kind: 'unsupported',
    originalKind: kind,
    author,
    nonce,
    createdAt,
    editedAt,
  };
}
