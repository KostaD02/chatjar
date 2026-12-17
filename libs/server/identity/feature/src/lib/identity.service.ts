import { Injectable } from '@nestjs/common';

import type { Request, Response } from 'express';

import {
  ActorRef,
  Credentials,
  ExceptionStatusKeys,
  Identity,
  IdentityExceptionKeys,
  PasswordChange,
  PasswordReset,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import { UserDocument } from '@chatjar/server/identity/domain';

import { AccountService } from './account.service';
import { ActorService, toUserActor } from './actor.service';
import { GuestService, GuestSession } from './guest.service';
import { clearCookie, readCookie, setCookie } from './identity-cookie';
import { PasswordResetService } from './password-reset.service';
import { SessionService, UserSession } from './session.service';

const { GUEST_COOKIE, SESSION_COOKIE } = IDENTITY_CONFIG;

@Injectable()
export class IdentityService {
  constructor(
    private readonly accountService: AccountService,
    private readonly actorService: ActorService,
    private readonly guestService: GuestService,
    private readonly passwordResetService: PasswordResetService,
    private readonly sessionService: SessionService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async load(request: Request, response: Response): Promise<Identity> {
    const session = await this.sessionService.resume(
      readCookie(request, SESSION_COOKIE),
    );

    if (session) {
      setCookie(response, SESSION_COOKIE, session.token);
      return this.toUserIdentity(session.user);
    }

    const guest = await this.guestService.resume(
      readCookie(request, GUEST_COOKIE),
    );

    return guest ? this.applyGuest(response, guest) : this.build();
  }

  async joinAsGuest(request: Request, response: Response): Promise<Identity> {
    const current = await this.load(request, response);

    return current.actor || current.needsSetup || current.ban
      ? current
      : this.applyGuest(response, await this.guestService.create());
  }

  async signUp(
    credentials: Credentials,
    request: Request,
    response: Response,
  ): Promise<Identity> {
    if (await this.actorService.findRestricted(request)) {
      this.throwRestricted();
    }

    const user = await this.accountService.signUp(credentials);

    return this.startSession(user, request, response);
  }

  async signIn(
    credentials: Credentials,
    request: Request,
    response: Response,
  ): Promise<Identity> {
    const user = await this.accountService.signIn(credentials);

    return this.startSession(user, request, response);
  }

  async setUp(credentials: Credentials, request: Request): Promise<Identity> {
    const { id, user } = await this.getSession(request, true);
    const updated = await this.accountService.setUp(user, credentials);

    await this.sessionService.deleteAll(user.id, id);

    return this.toUserIdentity(updated);
  }

  async changePassword(
    change: PasswordChange,
    request: Request,
  ): Promise<void> {
    const { id, user } = await this.getSession(request, false);

    await this.accountService.changePassword(user, change);
    await this.sessionService.deleteAll(user.id, id);
  }

  async resetPassword(
    reset: PasswordReset,
    request: Request,
    response: Response,
  ): Promise<Identity> {
    const user = await this.passwordResetService.use(reset);

    await this.sessionService.deleteAll(user.id);

    return this.startSession(user, request, response);
  }

  async leave(request: Request, response: Response): Promise<void> {
    const restricted = await this.actorService.findRestricted(request);

    // * Otherwise a muted guest could leave and come back with a new nickname
    if (restricted?.kind === 'guest') {
      this.throwRestricted();
    }

    await this.deleteCurrent(request);
    clearCookie(response, SESSION_COOKIE);
    clearCookie(response, GUEST_COOKIE);
  }

  private async startSession(
    user: UserDocument,
    request: Request,
    response: Response,
  ): Promise<Identity> {
    const token = await this.sessionService.create(user.id);

    await this.deleteCurrent(request);
    clearCookie(response, GUEST_COOKIE);
    setCookie(response, SESSION_COOKIE, token);

    return this.toUserIdentity(user);
  }

  private async deleteCurrent(request: Request): Promise<void> {
    await this.sessionService.delete(readCookie(request, SESSION_COOKIE));
    await this.guestService.delete(readCookie(request, GUEST_COOKIE));
  }

  private async getSession(
    request: Request,
    needsSetup: boolean,
  ): Promise<UserSession> {
    const session = await this.sessionService.resume(
      readCookie(request, SESSION_COOKIE),
    );

    return session?.user.needsSetup === needsSetup
      ? session
      : this.exceptionService.throw(
          ExceptionStatusKeys.Unauthorized,
          'Sign in first',
          [ExceptionStatusKeys.Unauthorized],
        );
  }

  private applyGuest(
    response: Response,
    guest: GuestSession,
  ): Promise<Identity> {
    setCookie(response, GUEST_COOKIE, guest.token);

    return this.toIdentity(guest.actor);
  }

  private async toUserIdentity(user: UserDocument): Promise<Identity> {
    return user.needsSetup
      ? this.build({ needsSetup: true })
      : this.toIdentity(toUserActor(user), user.role === 'admin');
  }

  private async toIdentity(
    actor: ActorRef,
    isAdmin = false,
  ): Promise<Identity> {
    const ban = await this.actorService.findBan(actor.id);
    const isShutOut =
      ban || (actor.kind === 'guest' && !this.guestService.isAllowed);

    return this.build({ actor: isShutOut ? null : actor, isAdmin, ban });
  }

  private build(identity: Partial<Identity> = {}): Identity {
    return {
      actor: null,
      needsSetup: false,
      isAdmin: false,
      ban: null,
      allowsGuests: this.guestService.isAllowed,
      ...identity,
    };
  }

  private throwRestricted(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.Forbidden,
      'Not possible while muted or banned',
      [IdentityExceptionKeys.Restricted],
    );
  }
}
