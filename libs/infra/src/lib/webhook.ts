import { ActorRef } from './actor';
import { DmChannel } from './channel';
import { EventEnvelope, MessageCreatedEvent } from './chat-event';

export const WEBHOOK_EVENT_TYPES = [
  'message.created',
  'dm.opened',
  'user.joined',
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

export type DmOpenedEvent = EventEnvelope<'dm.opened', { channel: DmChannel }>;

export type UserJoinedEvent = EventEnvelope<
  'user.joined',
  { user: ActorRef },
  null
>;

export type PingEvent = EventEnvelope<'ping', Record<string, never>, null>;

export type WebhookEvent =
  | MessageCreatedEvent
  | DmOpenedEvent
  | UserJoinedEvent
  | PingEvent;

export type WebhookFailureReason =
  | 'status'
  | 'timeout'
  | 'unreachable'
  | 'private_address';

export interface WebhookFailure {
  reason: WebhookFailureReason;
  statusCode: number | null;
  failedAt: string;
}

export interface Webhook {
  id: string;
  url: string;
  actor: ActorRef;
  events: WebhookEventType[];
  channelIds: string[];
  isActive: boolean;
  lastDeliveredAt: string | null;
  lastFailure: WebhookFailure | null;
  createdAt: string;
}

export interface WebhookDraft {
  url: string;
  events: WebhookEventType[];
  // * Empty means every channel
  channelIds: string[];
  // * Without a bot, the webhook sees what its owner sees
  botId: string | null;
}

export interface CreatedWebhook {
  webhook: Webhook;
  secret: string;
}

export const WEBHOOK_LIMITS = {
  URL_LENGTH: 2000,
  CHANNELS: 20,
  PER_USER: 5,
} as const;
