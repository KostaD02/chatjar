import { Model } from 'mongoose';

import { encryptPlainValues } from './encrypt-plain-values';

describe('encryptPlainValues', () => {
  it('replaces every plain value with an encrypted one', async () => {
    const collection = {
      find: vi.fn(() => [
        { _id: 1, value: 'one' },
        { _id: 2, value: 'two' },
      ]),
      updateOne: vi.fn(),
    };

    await encryptPlainValues(
      { collection } as unknown as Model<unknown>,
      'message.content',
      'encryptedContent',
      (value) => `sealed ${value}`,
    );

    expect(collection.find).toHaveBeenCalledWith(
      { 'message.content': { $exists: true } },
      { projection: { value: '$message.content' } },
    );
    expect(collection.updateOne.mock.calls).toEqual([
      [
        { _id: 1, 'message.content': { $exists: true } },
        {
          $set: { encryptedContent: 'sealed one' },
          $unset: { 'message.content': 1 },
        },
      ],
      [
        { _id: 2, 'message.content': { $exists: true } },
        {
          $set: { encryptedContent: 'sealed two' },
          $unset: { 'message.content': 1 },
        },
      ],
    ]);
  });
});
