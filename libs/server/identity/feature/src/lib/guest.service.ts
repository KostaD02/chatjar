import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
} from '@chatjar/infra';

import {
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import {
  createNickname,
  createToken,
  getExpiry,
  hashToken,
  IDENTITY_CONFIG,
  shouldRenew,
} from '@chatjar/server/identity/core';
import {
  GuestDocument,
  GuestRepository,
} from '@chatjar/server/identity/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { toJoinedEvent } from './joined-event';

export interface GuestSession {
  actor: ActorRef;
  token: string;
}

export function toGuestActor({ id, nickname }: GuestDocument): ActorRef {
  return { kind: 'guest', id, name: nickname };
}

@Injectable()
export class GuestService {
  constructor(
    private readonly guestRepository: GuestRepository,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly env: EnvironmentService,
    private readonly realtimeBus: RealtimeBus,
    private readonly webhookOutbox: WebhookOutbox,
  ) {}

  get isAllowed(): boolean {
    return this.env.get('ALLOW_GUESTS');
  }

  async resume(token: string | undefined): Promise<GuestSession | null> {
    if (!token) {
      return null;
    }

    const guest = await this.guestRepository.findActive(hashToken(token));

    if (!guest) {
      return null;
    }

    if (shouldRenew(guest.expiresAt)) {
      await this.guestRepository.extend(guest.id, getExpiry());
    }

    return { actor: toGuestActor(guest), token };
  }

  async create(): Promise<GuestSession> {
    if (!this.isAllowed) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Guests are turned off',
        [IdentityExceptionKeys.GuestsOff],
      );
    }

    const isAllowed = await this.rateLimitService.consume(
      'guests',
      this.env.get('GUESTS_PER_MINUTE'),
      60,
    );

    if (!isAllowed) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'Too many new guests, try again in a minute',
        [IdentityExceptionKeys.TooManyGuests],
      );
    }

    const token = createToken();

    for (let i = 0; i < IDENTITY_CONFIG.NICKNAME_ATTEMPTS; i++) {
      const guest = await this.guestRepository.create({
        nickname: createNickname(),
        tokenHash: hashToken(token),
        expiresAt: getExpiry(),
      });

      if (guest) {
        const actor = toGuestActor(guest);

        await this.webhookOutbox.add(...toJoinedEvent(actor));

        return { actor, token };
      }
    }

    return this.exceptionService.throw(
      ExceptionStatusKeys.ServiceUnavailable,
      'No free nickname found',
      [ExceptionStatusKeys.ServiceUnavailable],
    );
  }

  async delete(token: string | undefined): Promise<void> {
    const guest =
      token && (await this.guestRepository.delete(hashToken(token)));

    if (guest) {
      await this.realtimeBus.disconnect([guest.id]);
    }
  }
}
