import { ActorRef } from './actor';

export const IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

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

export type ImageType = (typeof IMAGE_TYPES)[number];

export interface ImageContent {
  text: string;
  type: ImageType;
  width: number;
  height: number;
}

export interface ImageMessage extends MessageBase<'image'> {
  content: ImageContent;
}

export interface UnsupportedMessage extends MessageBase<'unsupported'> {
  originalKind: string;
}

export type Message = TextMessage | ImageMessage;
export type MessageDraft = Pick<TextMessage, 'kind' | 'content'>;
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

export const IMAGE_LIMITS = {
  BYTES: 5 * 1024 * 1024,
  SIDE: 8000,
} as const;

function isTextMessage(message: UnparsedMessage): message is TextMessage {
  const content = message.content as Partial<TextMessage['content']> | null;

  return message.kind === 'text' && typeof content?.text === 'string';
}

function isImageMessage(message: UnparsedMessage): message is ImageMessage {
  const content = message.content as Partial<ImageContent> | null;

  return (
    message.kind === 'image' &&
    typeof content?.text === 'string' &&
    typeof content.width === 'number' &&
    typeof content.height === 'number'
  );
}

export function parseMessage(message: UnparsedMessage): ReceivedMessage {
  if (isTextMessage(message) || isImageMessage(message)) {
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
