import { Model, mongo } from 'mongoose';

import { ReadPositionRepository } from './read-position.repository';
import { ReadPositionEntity } from './read-position.schema';

const SAVED = { seqs: new Map([['channel-1', 4]]) };

const setup = () => {
  const model = {
    init: vi.fn(),
    create: vi.fn().mockResolvedValue(SAVED),
    findOne: vi.fn(() => ({
      exec: (): Promise<typeof SAVED | null> => Promise.resolve(SAVED),
    })),
    updateOne: vi.fn(() => ({
      exec: () => Promise.resolve({ modifiedCount: 1 }),
    })),
    updateMany: vi.fn(() => ({ exec: vi.fn() })),
  };
  const repository = new ReadPositionRepository(
    model as unknown as Model<ReadPositionEntity>,
  );

  return { repository, model };
};

describe('ReadPositionRepository', () => {
  it('returns the saved positions', async () => {
    const { repository, model } = setup();

    expect(await repository.find('user-1')).toEqual({ 'channel-1': 4 });
    expect(model.findOne).toHaveBeenCalledWith({ userId: 'user-1' });
  });

  it('returns null for someone who never had any', async () => {
    const { repository, model } = setup();
    model.findOne.mockReturnValue({ exec: () => Promise.resolve(null) });

    expect(await repository.find('user-1')).toBeNull();
  });

  it('returns the positions another request saved first', async () => {
    const { repository, model } = setup();
    model.create.mockRejectedValue(new mongo.MongoServerError({ code: 11000 }));

    expect(await repository.create('user-1', { 'channel-1': 9 })).toEqual({
      'channel-1': 4,
    });
  });

  it.each([
    [1, true],
    [0, false],
  ])('knows whether a position moved on', async (modifiedCount, expected) => {
    const { repository, model } = setup();
    model.updateOne.mockReturnValue({
      exec: () => Promise.resolve({ modifiedCount }),
    });

    expect(await repository.advance('user-1', 'channel-1', 6)).toBe(expected);
    expect(model.updateOne).toHaveBeenCalledWith(
      { userId: 'user-1' },
      { $max: { 'seqs.channel-1': 6 } },
    );
  });

  it.each([
    [5, 4],
    [1, { $in: [0, null] }],
  ])('moves on to %i only from the message before', async (seq, previous) => {
    const { repository, model } = setup();

    await repository.advanceFrom('user-1', 'channel-1', seq);

    expect(model.updateOne).toHaveBeenCalledWith(
      { userId: 'user-1', 'seqs.channel-1': previous },
      { $set: { 'seqs.channel-1': seq } },
    );
  });

  it('forgets a deleted channel for everyone', async () => {
    const { repository, model } = setup();

    await repository.forgetChannel('channel-1');

    expect(model.updateMany).toHaveBeenCalledWith(
      { 'seqs.channel-1': { $exists: true } },
      { $unset: { 'seqs.channel-1': 1 } },
    );
  });
});
