import { Message } from './message';

interface EventEnvelope<T extends string, D> {
  id: string;
  version: 1;
  type: T;
  occurredAt: string;
  channelId: string;
  data: D;
}

export type MessageCreatedEvent = EventEnvelope<
  'message.created',
  { message: Message }
>;

export type MessageDeletedEvent = EventEnvelope<
  'message.deleted',
  { messageId: string }
>;

export type ChatEvent = MessageCreatedEvent | MessageDeletedEvent;
