import { ActorRef } from './actor';
import { Channel } from './channel';
import { ChatEvent } from './chat-event';
import { ErrorKey } from './error-keys';
import { Message, MessageDraft } from './message';

export const REALTIME_CONFIG = {
  PATH: '/api/ws',
  HEARTBEAT_MS: 30_000,
} as const;

export const SocketCloseCodes = {
  Unauthorized: 4401,
} as const;

export interface SendMessageFrame {
  type: 'message.send';
  channelId: string;
  nonce: string;
  message: MessageDraft;
}

export type ClientFrame = SendMessageFrame;

export interface ReadyFrame {
  type: 'ready';
  actor: ActorRef;
  channels: Channel[];
}

export interface HeartbeatFrame {
  type: 'heartbeat';
}

export interface PresenceFrame {
  type: 'presence';
  online: number;
}

export interface AckFrame {
  type: 'ack';
  nonce: string;
  message: Message;
}

export interface ErrorFrame {
  type: 'error';
  nonce: string | null;
  errorKeys: ErrorKey[];
  message: string;
}

export interface EventFrame {
  type: 'event';
  event: ChatEvent;
}

export type ServerFrame =
  | ReadyFrame
  | HeartbeatFrame
  | PresenceFrame
  | AckFrame
  | ErrorFrame
  | EventFrame;
