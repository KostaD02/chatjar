import { Model, mongo } from 'mongoose';

import { GuestRepository } from './guest.repository';
import { GuestEntity } from './guest.schema';

const GUEST: GuestEntity = {
  nickname: 'quiet-otter-4821',
  tokenHash: 'hash',
  expiresAt: new Date(),
};

const setup = (create: () => Promise<unknown>) =>
  new GuestRepository({ create } as unknown as Model<GuestEntity>);

describe('GuestRepository', () => {
  describe('create', () => {
    it('returns the created guest', async () => {
      const repository = setup(() => Promise.resolve(GUEST));

      expect(await repository.create(GUEST)).toBe(GUEST);
    });

    it('returns null when the nickname is taken', async () => {
      const error = new mongo.MongoServerError({ code: 11000 });
      const repository = setup(() => Promise.reject(error));

      expect(await repository.create(GUEST)).toBeNull();
    });

    it('passes other database errors on', async () => {
      const error = new mongo.MongoServerError({ code: 1 });
      const repository = setup(() => Promise.reject(error));

      await expect(repository.create(GUEST)).rejects.toBe(error);
    });
  });
});
