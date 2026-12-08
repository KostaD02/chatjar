import { Injectable } from '@nestjs/common';

import { Page, UserSummary } from '@chatjar/infra';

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
    const items = documents
      .slice(0, IDENTITY_CONFIG.USERS_PAGE_SIZE)
      .map(({ id, username, role, createdAt }) => ({
        id,
        username,
        role,
        createdAt: createdAt.toISOString(),
      }));

    return { items, hasMore: documents.length > items.length };
  }
}
