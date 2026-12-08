import { Injectable } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  ModerationExceptionKeys,
  Page,
  Restriction,
  RestrictionDraft,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';

import { ActorService } from '@chatjar/server/identity/feature';
import {
  RestrictionDocument,
  RestrictionRepository,
} from '@chatjar/server/moderation/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';

const PAGE_SIZE = 50;
const MINUTE_MS = 60 * 1000;

@Injectable()
export class RestrictionService {
  constructor(
    private readonly restrictionRepository: RestrictionRepository,
    private readonly actorService: ActorService,
    private readonly exceptionService: ExceptionService,
    private readonly realtimeBus: RealtimeBus,
  ) {}

  async list(before?: string): Promise<Page<Restriction>> {
    const documents = await this.restrictionRepository.findPage(
      PAGE_SIZE + 1,
      before,
    );

    return {
      items: documents
        .slice(0, PAGE_SIZE)
        .map((document) => this.toRestriction(document)),
      hasMore: documents.length > PAGE_SIZE,
    };
  }

  async restrict(
    actorId: string,
    { type, minutes }: RestrictionDraft,
  ): Promise<void> {
    const { kind, name } = await this.findTarget(actorId);

    await this.restrictionRepository.save(actorId, {
      actorKind: kind,
      actorName: name,
      type,
      expiresAt: minutes ? new Date(Date.now() + minutes * MINUTE_MS) : null,
    });

    if (type === 'ban') {
      await this.realtimeBus.disconnect([actorId]);
    }
  }

  lift(actorId: string): Promise<void> {
    return this.restrictionRepository.delete(actorId);
  }

  private async findTarget(actorId: string): Promise<ActorRef> {
    const target = await this.actorService.find(actorId);

    if (!target) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.NotFound,
        'Nobody with this ID exists anymore',
        [ModerationExceptionKeys.ActorNotFound],
      );
    }

    if (target.isAdmin) {
      return this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Admins cannot be muted or banned',
        [ModerationExceptionKeys.AdminTarget],
      );
    }

    return target.actor;
  }

  private toRestriction(document: RestrictionDocument): Restriction {
    const { id, type, actorId, actorKind, actorName, expiresAt } = document;

    return {
      id,
      type,
      actor: { kind: actorKind, id: actorId, name: actorName },
      expiresAt: expiresAt?.toISOString() ?? null,
    };
  }
}
