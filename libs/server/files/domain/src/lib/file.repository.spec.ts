import { Model } from 'mongoose';

import { FileRepository } from './file.repository';
import { FileEntity } from './file.schema';

const DATA = Buffer.from('sealed');

const setup = (file: Partial<FileEntity> | null) => {
  const model = {
    create: vi.fn().mockResolvedValue({ id: 'file-1' }),
    findById: vi.fn(() => ({ exec: () => Promise.resolve(file) })),
  };
  const repository = new FileRepository(model as unknown as Model<FileEntity>);

  return { model, repository };
};

describe('FileRepository', () => {
  it('returns the id of a new file', async () => {
    const { model, repository } = setup(null);

    expect(await repository.create('channel-1', DATA)).toBe('file-1');
    expect(model.create).toHaveBeenCalledWith({
      channelId: 'channel-1',
      encryptedData: DATA,
    });
  });

  it('copies a file without its channel, so it outlives the channel', async () => {
    const { model, repository } = setup({
      channelId: 'channel-1',
      encryptedData: DATA,
    });

    await repository.copy('file-1', 'report-1');

    expect(model.create).toHaveBeenCalledWith({
      _id: 'report-1',
      encryptedData: DATA,
    });
  });

  it('copies nothing when the file is gone', async () => {
    const { model, repository } = setup(null);

    await repository.copy('file-1', 'report-1');

    expect(model.create).not.toHaveBeenCalled();
  });
});
