import { ActorRef } from './actor';
import { ApiScope } from './bot';
import { DmChannel } from './channel';
import { EventEnvelope, MessageCreatedEvent } from './chat-event';

export const WEBHOOK_EVENT_TYPES = [
  'message.created',
  'dm.opened',
  'user.joined',
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

export const WEBHOOK_SCOPES: Partial<Record<WebhookEventType, ApiScope>> = {
  'message.created': 'messages:read',
  'dm.opened': 'channels:read',
};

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
  channelIds: string[];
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
