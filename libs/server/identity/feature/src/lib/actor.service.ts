import { IncomingMessage } from 'node:http';

import { Injectable } from '@nestjs/common';

import { ActorRef } from '@chatjar/infra';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import { UserDocument } from '@chatjar/server/identity/domain';

import { GuestService } from './guest.service';
import { readCookie } from './identity-cookie';
import { SessionService } from './session.service';

export interface ActorSession {
  id: string;
  actor: ActorRef;
  isAdmin: boolean;
}

export function toUserActor({ id, username }: UserDocument): ActorRef {
  return { kind: 'user', id, name: username };
}

@Injectable()
export class ActorService {
  constructor(
    private readonly guestService: GuestService,
    private readonly sessionService: SessionService,
  ) {}

  async resolve(request: IncomingMessage): Promise<ActorSession | null> {
    const session = await this.sessionService.resume(
      readCookie(request, IDENTITY_CONFIG.SESSION_COOKIE),
    );

    if (session) {
      return session.user.needsSetup
        ? null
        : {
            id: session.id,
            actor: toUserActor(session.user),
            isAdmin: session.user.role === 'admin',
          };
    }

    const guest = await this.guestService.resume(
      readCookie(request, IDENTITY_CONFIG.GUEST_COOKIE),
    );

    return guest && { id: guest.actor.id, actor: guest.actor, isAdmin: false };
  }
}
