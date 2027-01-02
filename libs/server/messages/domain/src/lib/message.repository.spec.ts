import { Model, mongo } from 'mongoose';

import { MessageRepository, NewMessage } from './message.repository';
import { MessageEntity } from './message.schema';

const MESSAGE: NewMessage = {
  channelId: 'channel-1',
  seq: 1,
  kind: 'text',
  author: { kind: 'guest', id: 'guest-1', name: 'quiet-otter-4821' },
  encryptedContent: 'sealed',
  nonce: 'nonce-1',
};

const setup = (create: () => Promise<unknown>) =>
  new MessageRepository({ create } as unknown as Model<MessageEntity>);

describe('MessageRepository', () => {
  describe('create', () => {
    it('returns the created message', async () => {
      const repository = setup(() => Promise.resolve(MESSAGE));

      expect(await repository.create(MESSAGE)).toBe(MESSAGE);
    });

    it('returns null for a repeated nonce', async () => {
      const error = new mongo.MongoServerError({ code: 11000 });
      const repository = setup(() => Promise.reject(error));

      expect(await repository.create(MESSAGE)).toBeNull();
    });

    it('passes other database errors on', async () => {
      const error = new mongo.MongoServerError({ code: 1 });
      const repository = setup(() => Promise.reject(error));

      await expect(repository.create(MESSAGE)).rejects.toBe(error);
    });
  });
});
