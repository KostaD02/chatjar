import { Model, mongo } from 'mongoose';

import { ReportEntry } from '@chatjar/infra';

import { ReportRepository } from './report.repository';
import { ReportEntity } from './report.schema';

const REPORTED = {
  message: { id: 'message-1' } as ReportEntity['message'],
  encryptedContent: 'sealed',
};
const ENTRY: ReportEntry = {
  reporter: { kind: 'user', id: 'user-1', name: 'nino' },
  reason: 'spam',
};

const setup = () => {
  const exec = vi.fn().mockResolvedValue({});
  const updateOne = vi.fn((...args: unknown[]) => ({ args, exec }));
  const repository = new ReportRepository({
    updateOne,
  } as unknown as Model<ReportEntity>);

  return { repository, exec, updateOne };
};

describe('ReportRepository', () => {
  it('adds a person to the report only once', async () => {
    const { repository, exec, updateOne } = setup();

    exec.mockResolvedValue({ upsertedId: 'report-1' });

    expect(await repository.add(REPORTED, ENTRY)).toBe('report-1');
    expect(updateOne).toHaveBeenCalledOnce();
    expect(updateOne).toHaveBeenCalledWith(
      { messageId: 'message-1', 'entries.reporter.id': { $ne: 'user-1' } },
      expect.objectContaining({ $setOnInsert: REPORTED }),
      { upsert: true },
    );
  });

  it('tries again without creating when the report already exists', async () => {
    const { repository, exec, updateOne } = setup();
    exec.mockRejectedValueOnce(new mongo.MongoServerError({ code: 11000 }));

    expect(await repository.add(REPORTED, ENTRY)).toBeNull();
    expect(updateOne).toHaveBeenCalledTimes(2);
    expect(updateOne.mock.lastCall).toHaveLength(2);
  });

  it('passes other database errors on', async () => {
    const { repository, exec } = setup();
    const error = new mongo.MongoServerError({ code: 1 });
    exec.mockRejectedValue(error);

    await expect(repository.add(REPORTED, ENTRY)).rejects.toBe(error);
  });
});
