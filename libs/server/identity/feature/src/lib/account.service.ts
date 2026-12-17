import { Injectable } from '@nestjs/common';

import {
  Credentials,
  ExceptionStatusKeys,
  IdentityExceptionKey,
  IdentityExceptionKeys,
  PasswordChange,
} from '@chatjar/infra';

import {
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import {
  hashPassword,
  IDENTITY_CONFIG,
  isReservedUsername,
  verifyPassword,
} from '@chatjar/server/identity/core';
import { UserDocument, UserRepository } from '@chatjar/server/identity/domain';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { toUserActor } from './actor.service';
import { toJoinedEvent } from './joined-event';

@Injectable()
export class AccountService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly env: EnvironmentService,
    private readonly webhookOutbox: WebhookOutbox,
  ) {}

  async signUp({ username, password }: Credentials): Promise<UserDocument> {
    this.assertNotReserved(username);

    if (await this.userRepository.findByUsername(username)) {
      return this.throwUsernameTaken();
    }

    await this.consume(
      'sign-ups',
      this.env.get('SIGN_UPS_PER_MINUTE'),
      IdentityExceptionKeys.TooManySignUps,
    );

    const created = await this.userRepository.create({
      username,
      passwordHash: await hashPassword(password),
      role: 'user',
      needsSetup: false,
    });

    const user = created ?? this.throwUsernameTaken();

    await this.webhookOutbox.add(...toJoinedEvent(toUserActor(user)));

    return user;
  }

  async signIn({ username, password }: Credentials): Promise<UserDocument> {
    await this.consumePasswordAttempt(username);

    const user = await this.userRepository.findByUsername(username);

    if (user && (await this.isPassword(user, password))) {
      return user;
    }

    return this.exceptionService.throw(
      ExceptionStatusKeys.Unauthorized,
      'Wrong username or password',
      [IdentityExceptionKeys.WrongCredentials],
    );
  }

  async setUp(
    user: UserDocument,
    { username, password }: Credentials,
  ): Promise<UserDocument> {
    this.assertNotReserved(username);
    await this.consumePasswordAttempt(user.id);

    // * The first password was printed in the server log
    if (await this.isPassword(user, password)) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Choose a different password',
        [IdentityExceptionKeys.SamePassword],
      );
    }

    const updated = await this.userRepository.update(user.id, {
      username,
      passwordHash: await hashPassword(password),
      needsSetup: false,
    });

    return updated ?? this.throwUsernameTaken();
  }

  async changePassword(
    user: UserDocument,
    { currentPassword, newPassword }: PasswordChange,
  ): Promise<void> {
    await this.consumePasswordAttempt(user.id);

    if (!(await this.isPassword(user, currentPassword))) {
      this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'Wrong current password',
        [IdentityExceptionKeys.WrongPassword],
      );
    }

    await this.userRepository.changePassword(
      user.id,
      await hashPassword(newPassword),
    );
  }

  private async isPassword(
    user: UserDocument,
    password: string,
  ): Promise<boolean> {
    const hash = await this.userRepository.findPasswordHash(user.id);

    return !!hash && verifyPassword(password, hash);
  }

  // * Signed-in people are counted by ID, so failed sign-ins of others can't block them
  private consumePasswordAttempt(usernameOrId: string): Promise<void> {
    return this.consume(
      `passwords:${usernameOrId}`,
      IDENTITY_CONFIG.PASSWORD_ATTEMPTS_PER_MINUTE,
      IdentityExceptionKeys.TooManySignIns,
    );
  }

  private async consume(
    name: string,
    limit: number,
    errorKey: IdentityExceptionKey,
  ): Promise<void> {
    if (!(await this.rateLimitService.consume(name, limit, 60))) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'Too many attempts, try again in a minute',
        [errorKey],
      );
    }
  }

  private assertNotReserved(username: string): void {
    if (isReservedUsername(username)) {
      this.exceptionService.throw(
        ExceptionStatusKeys.BadRequest,
        'This username is reserved',
        [IdentityExceptionKeys.ReservedUsername],
      );
    }
  }

  private throwUsernameTaken(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.Conflict,
      'This username is taken',
      [IdentityExceptionKeys.UsernameTaken],
    );
  }
}
