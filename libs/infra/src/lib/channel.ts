export interface RoomChannel {
  id: string;
  type: 'room';
  slug: string;
  name: string;
  isMain: boolean;
  isRestricted: boolean;
  lastSeq: number;
  createdAt: string;
}

export type Channel = RoomChannel;

export interface ChannelRename {
  name: string;
}

export interface ChannelDraft extends ChannelRename {
  isRestricted: boolean;
}

export const CHANNEL_LIMITS = {
  NAME_LENGTH: 32,
} as const;
