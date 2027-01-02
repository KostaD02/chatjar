import {
  ActorRef,
  ExceptionStatusKeys,
  IdentityExceptionKeys,
  Message,
} from '@chatjar/infra';

import {
  EncryptionService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { FileRepository } from '@chatjar/server/files/domain';
import { ImageService, MessageService } from '@chatjar/server/messages/feature';
import {
  ReportRepository,
  RestrictionRepository,
} from '@chatjar/server/moderation/domain';

import { ReportService } from './report.service';

const NINO: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const SESSION = { id: 'session-1', actor: NINO, isAdmin: false };
const CONTENT = { text: 'buy coins' };
const SAVED = { id: 'message-1', kind: 'text' };
const MESSAGE = { ...SAVED, content: CONTENT } as Message;
const DRAFT = { reason: 'spam' };

const setup = () => {
  const repository = {
    add: vi.fn().mockResolvedValue('report-1'),
    delete: vi.fn(),
    findById: vi.fn().mockResolvedValue({
      message: SAVED,
      encryptedContent: 'sealed',
    }),
    findPage: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(3),
    encryptPlain: vi.fn(),
  };
  const restrictions = { findActive: vi.fn().mockResolvedValue(null) };
  const messageService = {
    find: vi.fn().mockResolvedValue(MESSAGE),
    decrypt: vi.fn().mockReturnValue({ kind: 'text', content: CONTENT }),
  };
  const files = { copy: vi.fn(), delete: vi.fn() };
  const images = {
    open: vi.fn().mockResolvedValue('file'),
    throwNotFound: () => {
      throw new Error('no image');
    },
  };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const service = new ReportService(
    repository as unknown as ReportRepository,
    restrictions as unknown as RestrictionRepository,
    messageService as unknown as MessageService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
    {
      encryptJson: (value: unknown) => `sealed ${JSON.stringify(value)}`,
    } as EncryptionService,
    files as unknown as FileRepository,
    images as unknown as ImageService,
  );

  return {
    service,
    repository,
    restrictions,
    messageService,
    rateLimit,
    files,
    images,
  };
};

describe('ReportService', () => {
  it('encrypts copies that were saved before', async () => {
    const { service, repository } = setup();

    await service.onModuleInit();

    expect(repository.encryptPlain.mock.calls[0][0](CONTENT)).toBe(
      'sealed {"text":"buy coins"}',
    );
  });

  it('keeps an encrypted copy of the reported message', async () => {
    const { service, repository } = setup();

    await service.create(SESSION, MESSAGE.id, DRAFT);

    expect(repository.add).toHaveBeenCalledWith(
      { message: SAVED, encryptedContent: 'sealed {"text":"buy coins"}' },
      { reporter: NINO, reason: 'spam' },
    );
  });

  it('copies a reported image once', async () => {
    const { service, repository, messageService, files } = setup();
    await service.create(SESSION, MESSAGE.id, DRAFT);

    expect(files.copy).not.toHaveBeenCalled();

    messageService.find.mockResolvedValue({ ...MESSAGE, kind: 'image' });
    await service.create(SESSION, MESSAGE.id, DRAFT);
    repository.add.mockResolvedValue(null);
    await service.create(SESSION, MESSAGE.id, DRAFT);

    expect(files.copy.mock.calls).toEqual([['message-1', 'report-1']]);
  });

  it('opens the copy of a reported image', async () => {
    const { service, repository, messageService, images } = setup();

    await expect(service.openImage('report-1')).rejects.toThrow('no image');

    const content = { ...CONTENT, type: 'image/png' };
    messageService.decrypt.mockReturnValue({ kind: 'image', content });

    expect(await service.openImage('report-1')).toBe('file');
    expect(images.open).toHaveBeenCalledWith('report-1', content);

    repository.findById.mockResolvedValue(null);

    await expect(service.openImage('report-1')).rejects.toThrow('no image');
  });

  it('deletes the copy with the report', async () => {
    const { service, repository, files } = setup();

    await service.resolve('report-1');

    expect(repository.delete).toHaveBeenCalledWith('report-1');
    expect(files.delete).toHaveBeenCalledWith('report-1');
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
    const { service, repository, messageService } = setup();
    const report = {
      id: 'report-1',
      message: MESSAGE,
      entries: [{ reporter: NINO, reason: 'spam' }],
    };
    repository.findPage.mockResolvedValue([
      {
        ...report,
        messageId: MESSAGE.id,
        message: SAVED,
        encryptedContent: 'sealed',
      },
    ]);

    expect(await service.list('report-2')).toEqual({
      items: [report],
      hasMore: false,
    });
    expect(messageService.decrypt).toHaveBeenCalledWith('text', 'sealed');
    expect(repository.findPage).toHaveBeenCalledWith(51, 'report-2');
    expect(await service.count()).toEqual({ count: 3 });
  });
});
