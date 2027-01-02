import {
  ActorRef,
  ExceptionStatusKeys,
  MessageExceptionKeys,
} from '@chatjar/infra';

import {
  EncryptionService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { FileRepository } from '@chatjar/server/files/domain';

import { ImageService } from './image.service';

const USER: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };

const buildGif = (width: number) => {
  const data = Buffer.from('GIF89a\0\0\x0a\0\0\0\0', 'latin1');
  data.writeUInt16LE(width, 6);

  return data;
};

const setup = () => {
  const files = {
    create: vi.fn().mockResolvedValue('file-1'),
    findById: vi
      .fn()
      .mockResolvedValue({ encryptedData: Buffer.from('sealed pixels') }),
    delete: vi.fn(),
  };
  const rateLimit = { consume: vi.fn().mockResolvedValue(true) };
  const encryption = {
    encryptBytes: (data: Buffer) => Buffer.from(`sealed ${data}`),
    decryptBytes: (data: Buffer) => data.subarray('sealed '.length),
  };
  const service = new ImageService(
    files as unknown as FileRepository,
    rateLimit as unknown as RateLimitService,
    encryption as unknown as EncryptionService,
    new ExceptionService(),
  );

  return { service, files, rateLimit };
};

describe('ImageService', () => {
  it('accepts an image of a user', async () => {
    const { service } = setup();

    expect(await service.check(USER, buildGif(20))).toEqual({
      type: 'image/gif',
      width: 20,
      height: 10,
    });
  });

  it('refuses guests', async () => {
    const { service, rateLimit } = setup();

    await expect(
      service.check({ ...USER, kind: 'guest' }, buildGif(20)),
    ).rejects.toMatchObject({
      status: 403,
      response: { errorKeys: [MessageExceptionKeys.ImagesNeedAccount] },
    });
    expect(rateLimit.consume).not.toHaveBeenCalled();
  });

  it('refuses too many images', async () => {
    const { service, rateLimit } = setup();
    rateLimit.consume.mockResolvedValue(false);

    await expect(service.check(USER, buildGif(20))).rejects.toMatchObject({
      status: 429,
      response: { errorKeys: [ExceptionStatusKeys.TooManyRequests] },
    });
  });

  it.each([
    ['other files', Buffer.from('hello'), 415, 'UnsupportedMediaType'],
    ['huge images', buildGif(8001), 413, 'PayloadTooLarge'],
  ] as const)('refuses %s', async (_, data, status, key) => {
    const { service } = setup();

    await expect(service.check(USER, data)).rejects.toMatchObject({
      status,
      response: { errorKeys: [ExceptionStatusKeys[key]] },
    });
  });

  it('only stores encrypted data and reads it back', async () => {
    const { service, files } = setup();

    expect(await service.save('channel-1', Buffer.from('pixels'))).toBe(
      'file-1',
    );
    expect(files.create).toHaveBeenCalledWith(
      'channel-1',
      Buffer.from('sealed pixels'),
    );

    const file = await service.open('file-1', { type: 'image/png' });

    expect(file.getHeaders().type).toBe('image/png');
    expect(file.getStream().read().toString()).toBe('pixels');
  });

  it('fails when the file is gone', async () => {
    const { service, files } = setup();
    files.findById.mockResolvedValue(null);

    await expect(
      service.open('file-1', { type: 'image/png' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
