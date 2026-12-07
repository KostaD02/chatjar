import { Injectable } from '@nestjs/common';

import {
  createToken,
  getExpiry,
  hashToken,
  shouldRenew,
} from '@chatjar/server/identity/core';
import {
  SessionRepository,
  UserDocument,
  UserRepository,
} from '@chatjar/server/identity/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

export interface UserSession {
  id: string;
  user: UserDocument;
  token: string;
}

@Injectable()
export class SessionService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly userRepository: UserRepository,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async resume(token: string | undefined): Promise<UserSession | null> {
    const session =
      token && (await this.sessionRepository.findActive(hashToken(token)));
    const user =
      session && (await this.userRepository.findById(session.userId));

    if (!user) {
      return null;
    }

    if (shouldRenew(session.expiresAt)) {
      await this.sessionRepository.extend(session.id, getExpiry());
    }

    return { id: session.id, user, token };
  }

  async create(userId: string): Promise<string> {
    const token = createToken();

    await this.sessionRepository.create({
      userId,
      tokenHash: hashToken(token),
      expiresAt: getExpiry(),
    });

    return token;
  }

  async delete(token: string | undefined): Promise<void> {
    const session =
      token && (await this.sessionRepository.delete(hashToken(token)));

    if (session) {
      await this.realtimeBus.disconnect([session.id]);
    }
  }

  async deleteAll(userId: string, exceptId?: string): Promise<void> {
    const ids = await this.sessionRepository.deleteAll(userId, exceptId);

    if (ids.length) {
      await this.realtimeBus.disconnect(ids);
    }
  }
}
