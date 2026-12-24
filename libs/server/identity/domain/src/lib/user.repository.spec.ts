import { Model, mongo } from 'mongoose';

import { NewUser, UserRepository } from './user.repository';
import { UserDocument, UserEntity } from './user.schema';

const USER: NewUser = {
  username: 'nino',
  passwordHash: 'hash',
  role: 'user',
  needsSetup: false,
};

const setup = (save: () => Promise<unknown>) =>
  new UserRepository({
    init: vi.fn(),
    create: save,
    findByIdAndUpdate: () => ({ exec: save }),
  } as unknown as Model<UserEntity>);

describe('UserRepository', () => {
  it('returns the saved user', async () => {
    const repository = setup(() => Promise.resolve(USER));

    expect(await repository.create(USER)).toBe(USER);
    expect(await repository.update('user-1', USER)).toBe(USER);
  });

  it('renews the setup password only if nobody changed the admin since', async () => {
    const findOneAndUpdate = vi.fn(() => ({ exec: vi.fn() }));
    const repository = new UserRepository({
      findOneAndUpdate,
    } as unknown as Model<UserEntity>);
    const updatedAt = new Date('2026-01-01');

    await repository.renewSetupPassword(
      { id: 'admin-1', updatedAt } as UserDocument,
      'hash',
    );

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'admin-1', needsSetup: true, updatedAt },
      { passwordHash: 'hash' },
      { returnDocument: 'after' },
    );
  });

  it('returns null when the username is taken', async () => {
    const error = new mongo.MongoServerError({ code: 11000 });
    const repository = setup(() => Promise.reject(error));

    expect(await repository.create(USER)).toBeNull();
    expect(await repository.update('user-1', USER)).toBeNull();
  });

  it('treats a search as plain text', async () => {
    const query = {
      sort: () => query,
      limit: () => query,
      exec: () => Promise.resolve([]),
    };
    const find = vi.fn(() => query);
    const repository = new UserRepository({
      find,
    } as unknown as Model<UserEntity>);

    await repository.findPage('a.*(', 10);

    expect(find).toHaveBeenCalledWith({ username: { $regex: 'a\\.\\*\\(' } });
  });

  it('passes other database errors on', async () => {
    const error = new mongo.MongoServerError({ code: 1 });
    const repository = setup(() => Promise.reject(error));

    await expect(repository.create(USER)).rejects.toBe(error);
  });
});
