import { readImage } from './read-image';

const buildGif = (width: number, height: number) => {
  const size = Buffer.alloc(4);
  size.writeUInt16LE(width, 0);
  size.writeUInt16LE(height, 2);

  return Buffer.concat([Buffer.from('GIF89a'), size, Buffer.alloc(16)]);
};

const buildJpeg = (width: number, height: number, orientation: number) => {
  const exif = Buffer.from(
    `ffe100224578696600004d4d002a0000000800010112000300000001000${orientation}000000000000`,
    'hex',
  );
  const frame = Buffer.from('ffc0001108000000000301220002110103110100', 'hex');
  frame.writeUInt16BE(height, 5);
  frame.writeUInt16BE(width, 7);

  return Buffer.concat([
    Buffer.from('ffd8', 'hex'),
    exif,
    frame,
    Buffer.alloc(16),
  ]);
};

describe('readImage', () => {
  it('reads the type and the size', () => {
    expect(readImage(buildGif(640, 480))).toEqual({
      type: 'image/gif',
      width: 640,
      height: 480,
    });
  });

  it.each([
    [1, 640, 480],
    [6, 480, 640],
  ])(
    'follows how a photo with orientation %i is shown',
    (orientation, width, height) => {
      expect(readImage(buildJpeg(640, 480, orientation))).toEqual({
        type: 'image/jpeg',
        width,
        height,
      });
    },
  );

  it.each([
    ['another format', '<svg width="10" height="10"></svg>'],
    ['text', 'hello'],
    ['nothing', ''],
  ])('refuses %s', (_, data) => {
    expect(readImage(Buffer.from(data))).toBeNull();
  });
});
