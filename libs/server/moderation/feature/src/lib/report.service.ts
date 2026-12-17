import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
  Page,
  Report,
  ReportCount,
  ReportDraft,
} from '@chatjar/infra';

import { ExceptionService, toPage } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { ActorSession } from '@chatjar/server/identity/feature';
import { MessageService } from '@chatjar/server/messages/feature';
import {
  ReportRepository,
  RestrictionRepository,
} from '@chatjar/server/moderation/domain';

const PAGE_SIZE = 50;
const REPORTS_PER_MINUTE = 5;

@Injectable()
export class ReportService {
  constructor(
    private readonly reportRepository: ReportRepository,
    private readonly restrictionRepository: RestrictionRepository,
    private readonly messageService: MessageService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async create(
    session: ActorSession,
    messageId: string,
    { reason }: ReportDraft,
  ): Promise<void> {
    const reporter = session.actor;

    await this.assertWithinLimit(reporter);
    await this.assertNotRestricted(reporter);

    const message = await this.messageService.find(session, messageId);

    await this.reportRepository.add(message, { reporter, reason });
  }

  async list(before?: string): Promise<Page<Report>> {
    const documents = await this.reportRepository.findPage(
      PAGE_SIZE + 1,
      before,
    );

    return toPage(documents, PAGE_SIZE, ({ id, message, entries }) => ({
      id,
      message,
      entries,
    }));
  }

  async count(): Promise<ReportCount> {
    return { count: await this.reportRepository.count() };
  }

  resolve(id: string): Promise<void> {
    return this.reportRepository.delete(id);
  }

  private async assertWithinLimit({ id }: ActorRef): Promise<void> {
    const isAllowed = await this.rateLimitService.consume(
      `reports:${id}`,
      REPORTS_PER_MINUTE,
      60,
    );

    if (!isAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'You are sending reports too fast',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }
  }

  // * Reasons reach the admins, so a mute also stops people who misuse reports
  private async assertNotRestricted({ id }: ActorRef): Promise<void> {
    if (await this.restrictionRepository.findActive(id)) {
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Muted people cannot report messages',
        [IdentityExceptionKeys.Restricted],
      );
    }
  }
}
