import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import {
  createToken,
  hashPassword,
  IDENTITY_CONFIG,
} from '@chatjar/server/identity/core';
import { UserDocument, UserRepository } from '@chatjar/server/identity/domain';

import { SessionService } from './session.service';

@Injectable()
export class FirstAdminService implements OnModuleInit {
  private readonly logger = new Logger(FirstAdminService.name);

  constructor(
    private readonly userRepository: UserRepository,
    private readonly sessionService: SessionService,
  ) {}

  async onModuleInit(): Promise<void> {
    const pending = await this.userRepository.findAdmin(true);

    if (!pending && (await this.userRepository.findAdmin())) {
      return;
    }

    const password = createToken();
    const admin = await this.save(pending, await hashPassword(password));

    if (admin) {
      this.logger.warn(
        `Sign in as "${admin.username}" with the password "${password}" to set up the admin account`,
      );
    }
  }

  // * A new password on every start until setup is done, in case the log is lost
  private async save(
    pending: UserDocument | null,
    passwordHash: string,
  ): Promise<UserDocument | null> {
    if (!pending) {
      return this.userRepository.create({
        username: IDENTITY_CONFIG.FIRST_ADMIN_USERNAME,
        passwordHash,
        role: 'admin',
        needsSetup: true,
      });
    }

    await this.sessionService.deleteAll(pending.id);

    return this.userRepository.renewSetupPassword(pending.id, passwordHash);
  }
}
