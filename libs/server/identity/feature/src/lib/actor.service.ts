import { IncomingMessage } from 'node:http';

import { Injectable } from '@nestjs/common';

import { ActorRef, Ban } from '@chatjar/infra';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import {
  GuestRepository,
  UserDocument,
  UserRepository,
} from '@chatjar/server/identity/domain';
import { RestrictionRepository } from '@chatjar/server/moderation/domain';

import { GuestService, toGuestActor } from './guest.service';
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
    private readonly guestRepository: GuestRepository,
    private readonly userRepository: UserRepository,
    private readonly restrictionRepository: RestrictionRepository,
  ) {}

  async resolve(request: IncomingMessage): Promise<ActorSession | null> {
    const session = await this.resume(request);

    return session && !(await this.findBan(session.actor.id)) ? session : null;
  }

  async findRestricted(request: IncomingMessage): Promise<ActorRef | null> {
    const session = await this.resume(request);

    return session &&
      (await this.restrictionRepository.findActive(session.actor.id))
      ? session.actor
      : null;
  }

  async findBan(actorId: string): Promise<Ban | null> {
    const restriction = await this.restrictionRepository.findActive(actorId);

    return restriction?.type === 'ban'
      ? { expiresAt: restriction.expiresAt?.toISOString() ?? null }
      : null;
  }

  async find(id: string): Promise<Omit<ActorSession, 'id'> | null> {
    const user = await this.userRepository.findById(id);

    if (user) {
      return { actor: toUserActor(user), isAdmin: user.role === 'admin' };
    }

    const guest = await this.guestRepository.findById(id);

    return guest && { actor: toGuestActor(guest), isAdmin: false };
  }

  async findUser(username: string): Promise<ActorRef | null> {
    const user = await this.userRepository.findByUsername(username);

    return user && toUserActor(user);
  }

  async findUsers(ids: string[]): Promise<ActorRef[]> {
    const users = await this.userRepository.findByIds(ids);

    return users.map((user) => toUserActor(user));
  }

  private async resume(request: IncomingMessage): Promise<ActorSession | null> {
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
