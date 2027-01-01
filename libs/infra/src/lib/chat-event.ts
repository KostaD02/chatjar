import { ApiScope } from './bot';
import { Channel, ReadPosition } from './channel';
import { Message } from './message';

export interface EventEnvelope<T extends string, D, C = string> {
  id: string;
  version: 1;
  type: T;
  occurredAt: string;
  channelId: C;
  data: D;
}

export type MessageCreatedEvent = EventEnvelope<
  'message.created',
  { message: Message }
>;

export type MessageUpdatedEvent = EventEnvelope<
  'message.updated',
  { message: Message }
>;

export type MessageDeletedEvent = EventEnvelope<
  'message.deleted',
  { messageId: string }
>;

export type ChannelCreatedEvent = EventEnvelope<
  'channel.created',
  { channel: Channel }
>;

export type ChannelUpdatedEvent = EventEnvelope<
  'channel.updated',
  { channel: Channel }
>;

export type ChannelDeletedEvent = EventEnvelope<
  'channel.deleted',
  Record<string, never>
>;

export type ChannelReadEvent = EventEnvelope<'channel.read', ReadPosition>;

export type ChatEvent =
  | MessageCreatedEvent
  | MessageUpdatedEvent
  | MessageDeletedEvent
  | ChannelCreatedEvent
  | ChannelUpdatedEvent
  | ChannelDeletedEvent
  | ChannelReadEvent;

export const EVENT_SCOPES: Record<ChatEvent['type'], ApiScope> = {
  'message.created': 'messages:read',
  'message.updated': 'messages:read',
  'message.deleted': 'messages:read',
  'channel.created': 'channels:read',
  'channel.updated': 'channels:read',
  'channel.deleted': 'channels:read',
  'channel.read': 'channels:read',
};
