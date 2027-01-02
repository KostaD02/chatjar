import {
  ActorRef,
  ChannelExceptionKeys,
  ExceptionStatusKeys,
  MessageExceptionKeys,
} from '@chatjar/infra';

import {
  EncryptionService,
  EnvironmentService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { ChannelService } from '@chatjar/server/channels/feature';
import { MessageRepository, NewMessage } from '@chatjar/server/messages/domain';
import { RestrictionRepository } from '@chatjar/server/moderation/domain';
import { RealtimeBus } from '@chatjar/server/realtime/data-access';
import { WebhookOutbox } from '@chatjar/server/webhooks/domain';

import { MESSAGE_CONFIG } from './message.constants';
import { MessageRequest, MessageService } from './message.service';

const GUEST: ActorRef = {
  kind: 'guest',
  id: 'guest-1',
  name: 'quiet-otter-4821',
};

const VIEWER = { actor: GUEST, isAdmin: false };
const AUDIENCE = { actorIds: [GUEST.id], includesAdmins: true };

const REQUEST: MessageRequest = {
  channelId: 'channel-1',
  nonce: 'nonce-1',
  message: { kind: 'text', content: { text: 'hello' } },
};

const seal = (content: unknown) => `sealed ${JSON.stringify(content)}`;
const HELLO = { text: 'hello' };

const buildDocument = (message: Partial<NewMessage> = {}) => ({
  id: 'message-1',
  channelId: 'channel-1',
  seq: 1,
  kind: 'text',
  author: GUEST,
  encryptedContent: seal(HELLO),
  nonce: 'nonce-1',
  createdAt: new Date('2026-01-01'),
  editedAt: null as Date | null,
  ...message,
});

const MESSAGE = {
  id: 'message-1',
  channelId: 'channel-1',
  seq: 1,
  kind: 'text',
  author: GUEST,
  content: HELLO,
  nonce: 'nonce-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  editedAt: null,
};

const setup = () => {
  const repository = {
    create: vi.fn((message: NewMessage) =>
      Promise.resolve<object | null>(buildDocument(message)),
    ),
    delete: vi.fn().mockResolvedValue(buildDocument()),
    edit: vi.fn((_: string, encryptedContent: string) =>
      Promise.resolve<object | null>({
        ...buildDocument({ encryptedContent }),
        editedAt: new Date('2026-01-02'),
      }),
    ),
    findById: vi.fn().mockResolvedValue(buildDocument()),
    findByNonce: vi.fn().mockResolvedValue(null),
    findLatest: vi.fn().mockResolvedValue([]),
    encryptPlain: vi.fn(),
  };
  const restrictions = { findActive: vi.fn().mockResolvedValue(null) };
  const channelService = {
    assertVisible: vi.fn(),
    takeNextSeq: vi.fn().mockResolvedValue({ seq: 1, audience: AUDIENCE }),
    findAudience: vi.fn().mockResolvedValue(AUDIENCE),
    findWritable: vi.fn().mockResolvedValue(AUDIENCE),
  };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const realtimeBus = { emit: vi.fn() };
  const webhookOutbox = { add: vi.fn() };
  const encryption = {
    encryptJson: seal,
    decryptJson: vi.fn((text: string) => JSON.parse(text.slice(7))),
  };
  const service = new MessageService(
    repository as unknown as MessageRepository,
    restrictions as unknown as RestrictionRepository,
    channelService as unknown as ChannelService,
    rateLimit as unknown as RateLimitService,
    new ExceptionService(),
    { get: () => 300 } as unknown as EnvironmentService,
    realtimeBus as unknown as RealtimeBus,
    webhookOutbox as unknown as WebhookOutbox,
    encryption as unknown as EncryptionService,
  );

  return {
    webhookOutbox,
    service,
    repository,
    restrictions,
    channelService,
    rateLimit,
    realtimeBus,
    encryption,
  };
};

describe('MessageService', () => {
  it('encrypts messages that were saved before', async () => {
    const { service, repository } = setup();

    await service.onModuleInit();

    expect(repository.encryptPlain.mock.calls[0][0](HELLO)).toBe(seal(HELLO));
  });

  describe('create', () => {
    it('saves the message and tells everyone in the channel', async () => {
      const { service, realtimeBus, webhookOutbox } = setup();
      const event = {
        type: 'message.created',
        channelId: 'channel-1',
        data: { message: MESSAGE },
      };

      expect(await service.create(VIEWER, REQUEST)).toEqual(MESSAGE);
      expect(realtimeBus.emit).toHaveBeenCalledWith(event, AUDIENCE);
      expect(webhookOutbox.add).toHaveBeenCalledWith(event, AUDIENCE);
    });

    it('only stores the content encrypted', async () => {
      const { service, repository } = setup();

      await service.create(VIEWER, REQUEST);

      const [saved] = repository.create.mock.calls[0];
      expect(saved).toMatchObject({ encryptedContent: seal(HELLO) });
      expect(saved).not.toHaveProperty('content');
    });

    it('returns the saved message when it is sent again', async () => {
      const { service, repository, channelService, realtimeBus } = setup();
      repository.findByNonce.mockResolvedValue(buildDocument());

      expect(await service.create(VIEWER, REQUEST)).toEqual(MESSAGE);
      expect(channelService.takeNextSeq).not.toHaveBeenCalled();
      expect(realtimeBus.emit).not.toHaveBeenCalled();
    });

    it('refuses a muted author, but still confirms what was saved before', async () => {
      const { service, repository, restrictions } = setup();
      restrictions.findActive.mockResolvedValue({ type: 'mute' });

      await expect(service.create(VIEWER, REQUEST)).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [MessageExceptionKeys.Muted] },
      });
      expect(repository.create).not.toHaveBeenCalled();

      repository.findByNonce.mockResolvedValue(buildDocument());

      expect(await service.create(VIEWER, REQUEST)).toEqual(MESSAGE);
    });

    it('spends the shared guest limit only on messages that can be sent', async () => {
      const { service, restrictions, rateLimit } = setup();
      const getNames = () => rateLimit.consume.mock.calls.map(([name]) => name);
      restrictions.findActive.mockResolvedValue({ type: 'mute' });

      await expect(service.create(VIEWER, REQUEST)).rejects.toBeDefined();

      expect(getNames()).toEqual(['messages:guest-1']);

      restrictions.findActive.mockResolvedValue(null);
      await service.create(VIEWER, REQUEST);

      expect(getNames()).toContain('guest-messages:channel-1');
    });

    it('does not bring a deleted message back when it is sent again', async () => {
      const { service, repository } = setup();
      repository.findByNonce.mockResolvedValue({
        ...buildDocument(),
        deletedAt: new Date(),
      });

      await expect(service.create(VIEWER, REQUEST)).rejects.toMatchObject({
        status: 404,
        response: { errorKeys: [MessageExceptionKeys.Deleted] },
      });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('returns the saved message when both copies arrive at once', async () => {
      const { service, repository, realtimeBus } = setup();
      repository.create.mockResolvedValue(null);
      repository.findByNonce
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(buildDocument());

      expect(await service.create(VIEWER, REQUEST)).toEqual(MESSAGE);
      expect(realtimeBus.emit).not.toHaveBeenCalled();
    });

    it('fails when the message could not be saved', async () => {
      const { service, repository } = setup();
      repository.create.mockResolvedValue(null);

      await expect(service.create(VIEWER, REQUEST)).rejects.toMatchObject({
        status: 500,
      });
    });

    it('refuses an author who sends too fast', async () => {
      const { service, repository, rateLimit } = setup();
      rateLimit.consume.mockResolvedValue(false);

      await expect(service.create(VIEWER, REQUEST)).rejects.toMatchObject({
        status: 429,
        response: { errorKeys: [ExceptionStatusKeys.TooManyRequests] },
      });
      expect(rateLimit.consume).toHaveBeenCalledTimes(1);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('refuses guests over their shared limit', async () => {
      const { service, rateLimit } = setup();
      rateLimit.consume.mockResolvedValueOnce(true).mockResolvedValue(false);

      await expect(service.create(VIEWER, REQUEST)).rejects.toMatchObject({
        status: 429,
        response: { errorKeys: [MessageExceptionKeys.TooManyFromGuests] },
      });
    });

    it('leaves users out of the guest limit', async () => {
      const { service, rateLimit } = setup();

      await service.create(
        { ...VIEWER, actor: { ...GUEST, kind: 'user' } },
        REQUEST,
      );

      expect(rateLimit.consume).toHaveBeenCalledTimes(1);
    });
  });

  describe('find', () => {
    it('returns the message', async () => {
      const { service } = setup();

      expect(await service.find(VIEWER, 'message-1')).toEqual(MESSAGE);
    });

    it('marks a message from another key as unreadable', async () => {
      const { service, encryption } = setup();
      encryption.decryptJson.mockReturnValue(null);

      expect(await service.find(VIEWER, 'message-1')).toEqual({
        ...MESSAGE,
        kind: 'unreadable',
        content: {},
      });
    });

    it('fails when the reader cannot see its channel', async () => {
      const { service, channelService } = setup();
      const hidden = new Error('hidden');
      channelService.assertVisible.mockRejectedValue(hidden);

      await expect(service.find(VIEWER, 'message-1')).rejects.toBe(hidden);
      expect(channelService.assertVisible).toHaveBeenCalledWith(
        'channel-1',
        VIEWER,
      );
    });

    it('fails when the message is gone', async () => {
      const { service, repository } = setup();
      repository.findById.mockResolvedValue(null);

      await expect(service.find(VIEWER, 'message-1')).rejects.toMatchObject({
        status: 404,
        response: { errorKeys: [MessageExceptionKeys.Deleted] },
      });
    });
  });

  describe('edit', () => {
    const EDIT = { content: { text: 'hello again' } };
    const edit = (service: MessageService, viewer = VIEWER, update = EDIT) =>
      service.edit(viewer, 'channel-1', 'message-1', update);

    it('changes the text and tells everyone in the channel', async () => {
      const { service, repository, realtimeBus, webhookOutbox } = setup();
      const message = {
        ...MESSAGE,
        ...EDIT,
        editedAt: '2026-01-02T00:00:00.000Z',
      };

      expect(await edit(service)).toEqual(message);
      expect(repository.edit).toHaveBeenCalledWith(
        'message-1',
        seal(EDIT.content),
      );
      expect(realtimeBus.emit).toHaveBeenCalledWith(
        { type: 'message.updated', channelId: 'channel-1', data: { message } },
        AUDIENCE,
      );
      expect(webhookOutbox.add).not.toHaveBeenCalled();
    });

    it('leaves a message alone when the text is the same', async () => {
      const { service, repository, realtimeBus } = setup();
      const same = { content: { text: 'hello' } };

      expect(await edit(service, VIEWER, same)).toEqual(MESSAGE);
      expect(repository.edit).not.toHaveBeenCalled();
      expect(realtimeBus.emit).not.toHaveBeenCalled();
    });

    it('refuses messages of others, also for admins', async () => {
      const { service, repository } = setup();
      const admin = { actor: { ...GUEST, id: 'user-1' }, isAdmin: true };

      await expect(edit(service, admin)).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [ExceptionStatusKeys.Forbidden] },
      });
      expect(repository.edit).not.toHaveBeenCalled();
    });

    it('refuses anything that is not text', async () => {
      const { service, repository } = setup();
      repository.findById.mockResolvedValue(buildDocument({ kind: 'image' }));

      await expect(edit(service)).rejects.toMatchObject({
        status: 400,
        response: { errorKeys: [MessageExceptionKeys.UnsupportedKind] },
      });
    });

    it('refuses a muted author and a blocked private chat', async () => {
      const { service, repository, restrictions, channelService } = setup();
      const blocked = new Error(ChannelExceptionKeys.Blocked);
      channelService.findWritable.mockRejectedValue(blocked);

      await expect(edit(service)).rejects.toBe(blocked);

      restrictions.findActive.mockResolvedValue({ type: 'mute' });

      await expect(edit(service)).rejects.toMatchObject({
        status: 403,
        response: { errorKeys: [MessageExceptionKeys.Muted] },
      });
      expect(repository.edit).not.toHaveBeenCalled();
    });

    it('counts as sending for the limits', async () => {
      const { service, repository, rateLimit } = setup();
      rateLimit.consume.mockResolvedValue(false);

      await expect(edit(service)).rejects.toMatchObject({ status: 429 });
      expect(rateLimit.consume.mock.calls[0][0]).toBe('messages:guest-1');
      expect(repository.findById).not.toHaveBeenCalled();
    });

    it('fails when the message is gone or in another channel', async () => {
      const { service, repository } = setup();
      const gone = {
        status: 404,
        response: { errorKeys: [MessageExceptionKeys.Deleted] },
      };
      repository.edit.mockResolvedValue(null);

      await expect(edit(service)).rejects.toMatchObject(gone);
      await expect(
        service.edit(VIEWER, 'channel-2', 'message-1', EDIT),
      ).rejects.toMatchObject(gone);
    });
  });

  describe('deleteOwn', () => {
    it('deletes only what the author wrote', async () => {
      const { service, repository } = setup();
      const other = { ...VIEWER, actor: { ...GUEST, id: 'guest-2' } };

      await expect(
        service.deleteOwn(other, 'channel-1', 'message-1'),
      ).rejects.toMatchObject({ status: 403 });
      expect(repository.delete).not.toHaveBeenCalled();

      await service.deleteOwn(VIEWER, 'channel-1', 'message-1');

      expect(repository.delete).toHaveBeenCalledWith('message-1');
    });
  });

  describe('delete', () => {
    it('deletes the message for everyone', async () => {
      const { service, repository, realtimeBus } = setup();

      await service.delete('message-1');

      expect(repository.delete).toHaveBeenCalledWith('message-1');
      expect(realtimeBus.emit).toHaveBeenCalledWith(
        {
          type: 'message.deleted',
          channelId: 'channel-1',
          data: { messageId: 'message-1' },
        },
        AUDIENCE,
      );
    });

    it('fails when the message is already gone', async () => {
      const { service, repository, realtimeBus } = setup();
      repository.delete.mockResolvedValue(null);

      await expect(service.delete('message-1')).rejects.toMatchObject({
        status: 404,
      });
      expect(realtimeBus.emit).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    const buildPage = (length: number) =>
      Array.from({ length }, (_, i) => buildDocument({ seq: length - i }));

    it('returns the oldest message first', async () => {
      const { service, repository } = setup();
      repository.findLatest.mockResolvedValue(buildPage(3));

      const { messages, hasMore } = await service.list(VIEWER, 'channel-1', 4);

      expect(messages.map(({ seq }) => seq)).toEqual([1, 2, 3]);
      expect(hasMore).toBe(false);
      expect(repository.findLatest).toHaveBeenCalledWith(
        'channel-1',
        MESSAGE_CONFIG.PAGE_SIZE + 1,
        4,
      );
    });

    it('reports that older messages exist', async () => {
      const { service, repository } = setup();
      repository.findLatest.mockResolvedValue(
        buildPage(MESSAGE_CONFIG.PAGE_SIZE + 1),
      );

      const { messages, hasMore } = await service.list(VIEWER, 'channel-1');

      expect(messages).toHaveLength(MESSAGE_CONFIG.PAGE_SIZE);
      expect(messages[0].seq).toBe(2);
      expect(hasMore).toBe(true);
    });
  });
});
