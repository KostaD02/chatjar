import { ActorRef } from '@chatjar/infra';

import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

export function toJoinedEvent(
  user: ActorRef,
): Parameters<WebhookOutbox['add']> {
  return [
    { type: 'user.joined', channelId: null, data: { user } },
    { actorIds: [], includesAdmins: true },
  ];
}
