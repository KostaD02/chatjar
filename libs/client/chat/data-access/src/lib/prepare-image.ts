import { ExceptionStatusKeys, IMAGE_LIMITS } from '@chatjar/infra';

import { KeyedError } from '@chatjar/client/infra/util';

const MAX_SIDE = 2048;
const QUALITY = 0.85;

export interface OutgoingImage {
  blob: Blob;
  width: number;
  height: number;
}

async function draw(
  bitmap: ImageBitmap,
  type: 'image/webp' | 'image/jpeg',
): Promise<OutgoingImage> {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');

  if (type === 'image/jpeg' && context) {
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
  }

  context?.drawImage(bitmap, 0, 0, width, height);

  return {
    blob: await canvas.convertToBlob({ type, quality: QUALITY }),
    width,
    height,
  };
}

// * Drawing it again also removes where and when a photo was taken
async function shrink(bitmap: ImageBitmap): Promise<OutgoingImage> {
  const image = await draw(bitmap, 'image/webp');

  return image.blob.type === 'image/webp' ? image : draw(bitmap, 'image/jpeg');
}

export async function prepareImage(file: File): Promise<OutgoingImage> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new KeyedError(ExceptionStatusKeys.UnsupportedMediaType);
  });
  const { width, height } = bitmap;
  const isAnimated = file.type === 'image/gif';
  const image = isAnimated
    ? { blob: file, width, height }
    : await shrink(bitmap);

  bitmap.close();

  if (image.blob.size > IMAGE_LIMITS.BYTES) {
    throw new KeyedError(ExceptionStatusKeys.PayloadTooLarge);
  }

  return image;
}
