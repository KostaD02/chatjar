export interface RoomChannel {
  id: string;
  type: 'room';
  slug: string;
  name: string;
  isMain: boolean;
  lastSeq: number;
  createdAt: string;
}

export type Channel = RoomChannel;

export interface ChannelDraft {
  name: string;
}

export const CHANNEL_LIMITS = {
  NAME_LENGTH: 32,
} as const;
