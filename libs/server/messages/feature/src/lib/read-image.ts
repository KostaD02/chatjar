import { imageSize } from 'image-size';

import { ImageContent, ImageType } from '@chatjar/infra';

const TYPES = new Map<string | undefined, ImageType>([
  ['gif', 'image/gif'],
  ['jpg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
]);

const FIRST_SIDEWAYS_ORIENTATION = 5;

export function readImage(data: Buffer): Omit<ImageContent, 'text'> | null {
  try {
    const { width, height, orientation = 1, type: format } = imageSize(data);
    const type = TYPES.get(format);

    if (!type || !width || !height) {
      return null;
    }

    return orientation < FIRST_SIDEWAYS_ORIENTATION
      ? { type, width, height }
      : { type, width: height, height: width };
  } catch {
    return null;
  }
}
