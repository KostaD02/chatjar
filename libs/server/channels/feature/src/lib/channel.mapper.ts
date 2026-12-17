import { Channel } from '@chatjar/infra';

import { ChannelDocument } from '@chatjar/server/channels/domain';
import { Audience } from '@chatjar/server/realtime/data-access';

export function toChannel(channel: ChannelDocument): Channel {
  const { id, type, slug, name, isMain, isRestricted, lastSeq, createdAt } =
    channel;

  return {
    id,
    type,
    slug,
    name,
    isMain,
    isRestricted: !!isRestricted,
    lastSeq,
    createdAt: createdAt.toISOString(),
  };
}

export function toAudience(channel: ChannelDocument): Audience | null {
  return channel.isRestricted
    ? { actorIds: channel.memberIds, includesAdmins: true }
    : null;
}
