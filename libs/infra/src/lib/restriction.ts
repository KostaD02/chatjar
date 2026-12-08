import { ActorRef } from './actor';

export type RestrictionType = 'mute' | 'ban';

export interface RestrictionDraft {
  type: RestrictionType;
  minutes: number | null;
}

export interface Restriction {
  id: string;
  type: RestrictionType;
  actor: ActorRef;
  expiresAt: string | null;
}

export const RESTRICTION_LIMITS = {
  MAX_MINUTES: 365 * 24 * 60,
} as const;
