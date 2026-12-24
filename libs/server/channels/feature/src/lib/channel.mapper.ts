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
    lastMessageAt: toIsoString(channel.lastMessageAt),
    createdAt: createdAt.toISOString(),
  };
}

export function toDm(
  {
    id,
    memberIds,
    blockedBy,
    lastSeq,
    lastMessageAt,
    createdAt,
  }: ChannelDocument,
  users: ActorRef[],
  viewerId?: string,
): DmChannel {
  return {
    id,
    type: 'dm',
    members: users.filter((user) => memberIds.includes(user.id)),
    isBlocked: !!viewerId && blockedBy.includes(viewerId),
    lastSeq,
    lastMessageAt: toIsoString(lastMessageAt),
    createdAt: createdAt.toISOString(),
  };
}

// * Channels from before the field existed don't have it
function toIsoString(date: Date | null | undefined): string | null {
  return date?.toISOString() ?? null;
}

export function toAudience(channel: ChannelDocument): Audience | null {
  return channel.isRestricted
    ? { actorIds: channel.memberIds, includesAdmins: channel.type === 'room' }
    : null;
}
