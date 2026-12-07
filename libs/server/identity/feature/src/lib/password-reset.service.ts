import { Injectable } from '@nestjs/common';

import {
  ACCOUNT_LIMITS,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
  PasswordReset,
  ResetLink,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import {
  createToken,
  hashPassword,
  hashToken,
} from '@chatjar/server/identity/core';
import { UserDocument, UserRepository } from '@chatjar/server/identity/domain';

const LIFETIME_MS = ACCOUNT_LIMITS.RESET_LINK_HOURS * 60 * 60 * 1000;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly exceptionService: ExceptionService,
  ) {}

  async create(userId: string): Promise<ResetLink> {
    const token = createToken();
    const isSaved = await this.userRepository.saveReset(
      userId,
      hashToken(token),
      new Date(Date.now() + LIFETIME_MS),
    );

    return isSaved
      ? { token }
      : this.exceptionService.throw(
          ExceptionStatusKeys.NotFound,
          'User not found',
          [ExceptionStatusKeys.NotFound],
        );
  }

  async use({ token, password }: PasswordReset): Promise<UserDocument> {
    const tokenHash = hashToken(token);

    // * Checked first, so made-up links can't keep the server busy hashing
    const user =
      (await this.userRepository.hasReset(tokenHash)) &&
      (await this.userRepository.useReset(
        tokenHash,
        await hashPassword(password),
      ));

    return (
      user ||
      this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Invalid or expired reset link',
        [IdentityExceptionKeys.InvalidResetLink],
      )
    );
  }
}
