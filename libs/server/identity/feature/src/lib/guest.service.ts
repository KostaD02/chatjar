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
  GUEST_CONFIG,
  hashToken,
} from '@chatjar/server/identity/core';
import {
  GuestDocument,
  GuestRepository,
} from '@chatjar/server/identity/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

export interface GuestSession {
  actor: ActorRef;
  token: string;
}

@Injectable()
export class GuestService {
  constructor(
    private readonly guestRepository: GuestRepository,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly env: EnvironmentService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async resume(token: string | undefined): Promise<GuestSession | null> {
    if (!token) {
      return null;
    }

    const guest = await this.guestRepository.findActive(hashToken(token));

    if (!guest) {
      return null;
    }

    const expiresAt = this.getExpiry();

    if (
      expiresAt.getTime() - guest.expiresAt.getTime() >
      GUEST_CONFIG.RENEW_AFTER_MS
    ) {
      await this.guestRepository.extend(guest.id, expiresAt);
    }

    return { actor: this.toActor(guest), token };
  }

  async create(): Promise<GuestSession> {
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

    for (let i = 0; i < GUEST_CONFIG.NICKNAME_ATTEMPTS; i++) {
      const guest = await this.guestRepository.create({
        nickname: createNickname(),
        tokenHash: hashToken(token),
        expiresAt: this.getExpiry(),
      });

      if (guest) {
        return { actor: this.toActor(guest), token };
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
      await this.realtimeBus.disconnect(guest.id);
    }
  }

  private getExpiry(): Date {
    return new Date(Date.now() + GUEST_CONFIG.LIFETIME_MS);
  }

  private toActor(guest: GuestDocument): ActorRef {
    return { kind: 'guest', id: guest.id, name: guest.nickname };
  }
}
