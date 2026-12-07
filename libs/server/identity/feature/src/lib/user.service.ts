import { Injectable } from '@nestjs/common';

import { UserPage } from '@chatjar/infra';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';
import { UserRepository } from '@chatjar/server/identity/domain';

@Injectable()
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  async list(search = '', before?: string): Promise<UserPage> {
    const documents = await this.userRepository.findPage(
      search,
      IDENTITY_CONFIG.USERS_PAGE_SIZE + 1,
      before,
    );
    const users = documents
      .slice(0, IDENTITY_CONFIG.USERS_PAGE_SIZE)
      .map(({ id, username, role, createdAt }) => ({
        id,
        username,
        role,
        createdAt: createdAt.toISOString(),
      }));

    return { users, hasMore: documents.length > users.length };
  }
}
