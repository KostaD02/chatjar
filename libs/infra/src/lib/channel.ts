export interface RoomChannel {
  id: string;
  type: 'room';
  slug: string;
  name: string;
  isMain: boolean;
  createdAt: string;
}

export type Channel = RoomChannel;
