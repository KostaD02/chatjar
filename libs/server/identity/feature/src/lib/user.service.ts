import { Injectable } from '@nestjs/common';

import { Page, UserSummary } from '@chatjar/infra';

import { toPage } from '@chatjar/server/infra/core';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import { UserRepository } from '@chatjar/server/identity/domain';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  async list(search = '', before?: string): Promise<Page<UserSummary>> {
    const documents = await this.userRepository.findPage(
      search,
      IDENTITY_CONFIG.USERS_PAGE_SIZE + 1,
      before,
    );

    return toPage(
      documents,
      IDENTITY_CONFIG.USERS_PAGE_SIZE,
      ({ id, username, role, createdAt }) => ({
        id,
        username,
        role,
        createdAt: createdAt.toISOString(),
      }),
    );
  }
}
