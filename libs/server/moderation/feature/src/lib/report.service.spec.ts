import {
  ActorRef,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
  Message,
} from '@chatjar/infra';

import { ExceptionService } from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { MessageService } from '@chatjar/server/messages/feature';
import {
  ReportRepository,
  RestrictionRepository,
} from '@chatjar/server/moderation/domain';

import { ReportService } from './report.service';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const SESSION = { id: 'session-1', actor: NINO, isAdmin: false };
const MESSAGE = { id: 'message-1', kind: 'text' } as Message;
const DRAFT = { reason: 'spam' };

const setup = () => {
  const repository = {
    add: vi.fn(),
    findPage: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(3),
  };
  const restrictions = { findActive: vi.fn().mockResolvedValue(null) };
  const messageService = { find: vi.fn().mockResolvedValue(MESSAGE) };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const service = new ReportService(
    repository as unknown as ReportRepository,
    restrictions as unknown as RestrictionRepository,
    messageService as unknown as MessageService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
  );

  return { service, repository, restrictions, rateLimit };
};

describe('ReportService', () => {
  it('keeps a copy of the reported message', async () => {
    const { service, repository } = setup();

    await service.create(SESSION, MESSAGE.id, DRAFT);

    expect(repository.add).toHaveBeenCalledWith(MESSAGE, {
      reporter: NINO,
      reason: 'spam',
    });
  });

  it('refuses a muted person', async () => {
    const { service, repository, restrictions } = setup();
    restrictions.findActive.mockResolvedValue({ type: 'mute' });

    await expect(
      service.create(SESSION, MESSAGE.id, DRAFT),
    ).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [IdentityExceptionKeys.Restricted] },
    });
    expect(repository.add).not.toHaveBeenCalled();
  });

  it('refuses a person who reports too fast', async () => {
    const { service, repository, rateLimit } = setup();
    rateLimit.consume.mockResolvedValue(false);

    await expect(
      service.create(SESSION, MESSAGE.id, DRAFT),
    ).rejects.toMatchObject({
      status: 429,
      response: { errorKeys: [ExceptionStatusKeys.TooManyRequests] },
    });
    expect(repository.add).not.toHaveBeenCalled();
  });

  it('lists and counts the reports', async () => {
    const { service, repository } = setup();
    const report = {
      id: 'report-1',
      message: MESSAGE,
      entries: [{ reporter: NINO, reason: 'spam' }],
    };
    repository.findPage.mockResolvedValue([
      { ...report, messageId: MESSAGE.id },
    ]);

    expect(await service.list('report-2')).toEqual({
      items: [report],
      hasMore: false,
    });
    expect(repository.findPage).toHaveBeenCalledWith(51, 'report-2');
    expect(await service.count()).toEqual({ count: 3 });
  });
});
