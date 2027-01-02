import { Injectable, OnModuleInit, StreamableFile } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
  Page,
  Report,
  ReportCount,
  ReportDraft,
} from '@chatjar/infra';

import {
  EncryptionService,
  ExceptionService,
  toPage,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { FileRepository } from '@chatjar/server/files/domain';
import { ActorSession } from '@chatjar/server/identity/feature';
import { ImageService, MessageService } from '@chatjar/server/messages/feature';
import {
  ReportRepository,
  RestrictionRepository,
} from '@chatjar/server/moderation/domain';

const PAGE_SIZE = 50;
const REPORTS_PER_MINUTE = 5;

@Injectable()
export class ReportService implements OnModuleInit {
  constructor(
    private readonly reportRepository: ReportRepository,
    private readonly restrictionRepository: RestrictionRepository,
    private readonly messageService: MessageService,
    private readonly rateLimitService: RateLimitService,
    private readonly exceptionService: ExceptionService,
    private readonly encryptionService: EncryptionService,
    private readonly fileRepository: FileRepository,
    private readonly imageService: ImageService,
  ) {}

  onModuleInit(): Promise<void> {
    return this.reportRepository.encryptPlain((content) =>
      this.encryptionService.encryptJson(content),
    );
  }

  async create(
    session: ActorSession,
    messageId: string,
    { reason }: ReportDraft,
  ): Promise<void> {
    const reporter = session.actor;

    await this.assertWithinLimit(reporter);
    await this.assertNotRestricted(reporter);

    const { content, ...message } = await this.messageService.find(
      session,
      messageId,
    );
    const encryptedContent = this.encryptionService.encryptJson(content);

    const reportId = await this.reportRepository.add(
      { message, encryptedContent },
      { reporter, reason },
    );

    if (reportId && message.kind === 'image') {
      await this.fileRepository.copy(messageId, reportId);
    }
  }

  async list(before?: string): Promise<Page<Report>> {
    const documents = await this.reportRepository.findPage(
      PAGE_SIZE + 1,
      before,
    );

    return toPage(
      documents,
      PAGE_SIZE,
      ({ id, message, encryptedContent, entries }) => ({
        id,
        message: {
          ...message,
          ...this.messageService.decrypt(message.kind, encryptedContent),
        },
        entries,
      }),
    );
  }

  async count(): Promise<ReportCount> {
    return { count: await this.reportRepository.count() };
  }

  async openImage(id: string): Promise<StreamableFile> {
    const report =
      (await this.reportRepository.findById(id)) ??
      this.imageService.throwNotFound();
    const { kind, content } = this.messageService.decrypt(
      report.message.kind,
      report.encryptedContent,
    );

    return kind === 'image'
      ? this.imageService.open(id, content)
      : this.imageService.throwNotFound();
  }

  async resolve(id: string): Promise<void> {
    await this.reportRepository.delete(id);
    await this.fileRepository.delete(id);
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
