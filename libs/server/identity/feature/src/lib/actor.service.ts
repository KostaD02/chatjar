import { IncomingMessage } from 'node:http';

import { Injectable } from '@nestjs/common';

import { ActorRef, ApiScope, Ban } from '@chatjar/infra';

import { BotDocument, BotRepository } from '@chatjar/server/bots/domain';
import {
  hashToken,
  IDENTITY_CONFIG,
  readApiKey,
} from '@chatjar/server/identity/core';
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
  bot?: { ownerId: string; scopes: ApiScope[] };
}

export function toUserActor({ id, username }: UserDocument): ActorRef {
  return { kind: 'user', id, name: username };
}

function toBotActor({ id, name }: BotDocument): ActorRef {
  return { kind: 'bot', id, name };
}

const USED_PRECISION_MS = 60 * 1000;
const SEARCH_LIMIT = 20;

@Injectable()
export class ActorService {
  constructor(
    private readonly guestService: GuestService,
    private readonly sessionService: SessionService,
    private readonly guestRepository: GuestRepository,
    private readonly userRepository: UserRepository,
    private readonly botRepository: BotRepository,
    private readonly restrictionRepository: RestrictionRepository,
  ) {}

  async resolve(request: IncomingMessage): Promise<ActorSession | null> {
    const session = await this.resume(request);

    if (session?.actor.kind === 'guest' && !this.guestService.isAllowed) {
      return null;
    }

    return session &&
      !(await this.findBan(session.actor.id, session.bot?.ownerId))
      ? session
      : null;
  }

  async findRestricted(request: IncomingMessage): Promise<ActorRef | null> {
    const session = await this.resume(request);

    return session &&
      (await this.restrictionRepository.findActive(session.actor.id))
      ? session.actor
      : null;
  }

  async findBan(actorId: string, ownerId?: string): Promise<Ban | null> {
    const restriction = await this.restrictionRepository.findActive(
      actorId,
      ownerId,
    );

    return restriction?.type === 'ban'
      ? { expiresAt: restriction.expiresAt?.toISOString() ?? null }
      : null;
  }

  async find(id: string): Promise<Omit<ActorSession, 'id'> | null> {
    const user = await this.userRepository.findById(id);

    if (user) {
      return { actor: toUserActor(user), isAdmin: user.role === 'admin' };
    }

    const bot = await this.botRepository.findById(id);

    if (bot) {
      return { actor: toBotActor(bot), isAdmin: false };
    }

    const guest = await this.guestRepository.findById(id);

    return guest && { actor: toGuestActor(guest), isAdmin: false };
  }

  // * An account is a user or a bot
  async findAccount(name: string): Promise<ActorRef | null> {
    const user = await this.userRepository.findByUsername(name);

    if (user) {
      return toUserActor(user);
    }

    const bot = await this.botRepository.findByName(name);

    return bot && toBotActor(bot);
  }

  async findAccounts(ids: string[]): Promise<ActorRef[]> {
    const [users, bots] = await Promise.all([
      this.userRepository.findByIds(ids),
      this.botRepository.findByIds(ids),
    ]);

    return [...users.map(toUserActor), ...bots.map(toBotActor)];
  }

  async searchAccounts(search: string): Promise<ActorRef[]> {
    const [users, bots] = await Promise.all([
      this.userRepository.findPage(search, SEARCH_LIMIT),
      this.botRepository.search(search, SEARCH_LIMIT),
    ]);

    // * Admins already see every channel
    return [
      ...users.filter(({ role }) => role === 'user').map(toUserActor),
      ...bots.map(toBotActor),
    ];
  }

  private async resumeBot(key: string): Promise<ActorSession | null> {
    const bot = await this.botRepository.findByKey(hashToken(key));

    if (!bot) {
      return null;
    }

    const { id, ownerId, scopes, lastUsedAt } = bot;

    if (Date.now() - (lastUsedAt?.getTime() ?? 0) > USED_PRECISION_MS) {
      await this.botRepository.markUsed(id);
    }

    return {
      id,
      actor: toBotActor(bot),
      isAdmin: false,
      bot: { ownerId, scopes },
    };
  }

  private async resume(request: IncomingMessage): Promise<ActorSession | null> {
    const apiKey = readApiKey(request.headers);

    if (apiKey) {
      return this.resumeBot(apiKey);
    }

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
