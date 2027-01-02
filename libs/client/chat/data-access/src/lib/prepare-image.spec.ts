import { ExceptionStatusKeys, IMAGE_LIMITS } from '@chatjar/infra';

import { prepareImage } from './prepare-image';

const setup = (width: number, height: number, supported = 'image/webp') => {
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  const bitmap = { width, height, close: vi.fn() };
  const createImageBitmap = vi.fn().mockResolvedValue(bitmap);

  class Canvas {
    getContext = () => context;
    convertToBlob = ({ type }: { type: string }) =>
      Promise.resolve(
        new Blob(['pixels'], {
          type: [supported, 'image/jpeg'].includes(type) ? type : 'image/png',
        }),
      );
  }

  vi.stubGlobal('createImageBitmap', createImageBitmap);
  vi.stubGlobal('OffscreenCanvas', Canvas);

  return { context, bitmap, createImageBitmap };
};

const buildFile = (type: string, size = 10) =>
  new File([new Uint8Array(size)], 'photo', { type });

describe('prepareImage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shrinks a large photo', async () => {
    const { bitmap, context } = setup(4096, 3072);

    const { blob, width, height } = await prepareImage(buildFile('image/jpeg'));

    expect([width, height]).toEqual([2048, 1536]);
    expect(blob.type).toBe('image/webp');
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 2048, 1536);
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it('never enlarges a small one', async () => {
    setup(20, 10);

    expect(await prepareImage(buildFile('image/png'))).toMatchObject({
      width: 20,
      height: 10,
    });
  });

  it('uses JPEG on white where the browser cannot write WebP', async () => {
    const { context } = setup(20, 10, 'none');

    const { blob } = await prepareImage(buildFile('image/png'));

    expect(blob.type).toBe('image/jpeg');
    expect(context.fillRect).toHaveBeenCalledOnce();
  });

  it('keeps a GIF as it is, so it stays animated', async () => {
    const { context } = setup(4096, 3072);
    const file = buildFile('image/gif');

    expect(await prepareImage(file)).toEqual({
      blob: file,
      width: 4096,
      height: 3072,
    });
    expect(context.drawImage).not.toHaveBeenCalled();
  });

  it('refuses what the browser cannot open or what stays too large', async () => {
    const { createImageBitmap } = setup(20, 10);

    await expect(
      prepareImage(buildFile('image/gif', IMAGE_LIMITS.BYTES + 1)),
    ).rejects.toMatchObject({ key: ExceptionStatusKeys.PayloadTooLarge });

    createImageBitmap.mockRejectedValue(new Error('broken'));

    await expect(prepareImage(buildFile('text/plain'))).rejects.toMatchObject({
      key: ExceptionStatusKeys.UnsupportedMediaType,
    });
  });
});
