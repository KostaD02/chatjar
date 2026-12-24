import { ActorRef } from './actor';

export interface RoomChannel {
  id: string;
  type: 'room';
  slug: string;
  name: string;
  isMain: boolean;
  isRestricted: boolean;
  lastSeq: number;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface DmChannel {
  id: string;
  type: 'dm';
  members: ActorRef[];
  // * Only true for the person who blocked the other one
  isBlocked: boolean;
  lastSeq: number;
  lastMessageAt: string | null;
  createdAt: string;
}

export type Channel = RoomChannel | DmChannel;

export interface DmDraft {
  username: string;
}

export interface ChannelUpdate {
  name: string;
  // * Left out, it stays as it is
  isRestricted?: boolean;
}

export interface ChannelDraft extends ChannelUpdate {
  isRestricted: boolean;
}

// * The last seq read in each channel, by channel ID
export type ReadPositions = Record<string, number>;

export interface ReadPosition {
  seq: number;
}

export const CHANNEL_LIMITS = {
  NAME_LENGTH: 32,
} as const;
