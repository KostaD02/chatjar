import { ActorRef, DmChannel, RoomChannel } from '@chatjar/infra';

import { ChannelDocument } from '@chatjar/server/channels/domain';
import { Audience } from '@chatjar/server/realtime/data-access';

export function toRoom(channel: ChannelDocument): RoomChannel {
  const { id, slug, name, isMain, isRestricted, lastSeq, createdAt } = channel;

  return {
    id,
    type: 'room',
    slug,
    name,
    isMain,
    isRestricted: !!isRestricted,
    lastSeq,
    createdAt: createdAt.toISOString(),
  };
}

export function toDm(
  { id, memberIds, blockedBy, lastSeq, createdAt }: ChannelDocument,
  users: ActorRef[],
  viewerId?: string,
): DmChannel {
  return {
    id,
    type: 'dm',
    members: users.filter((user) => memberIds.includes(user.id)),
    isBlocked: !!viewerId && blockedBy.includes(viewerId),
    lastSeq,
    createdAt: createdAt.toISOString(),
  };
}

export function toAudience(channel: ChannelDocument): Audience | null {
  return channel.isRestricted
    ? { actorIds: channel.memberIds, includesAdmins: channel.type === 'room' }
    : null;
}
