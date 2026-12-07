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

export type ChatEvent = MessageCreatedEvent;
