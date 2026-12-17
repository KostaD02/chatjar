import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { ChannelRenameDto } from './channel.dto';

describe('ChannelRenameDto', () => {
  it('cleans up spaces in the name', () => {
    const dto = plainToInstance(ChannelRenameDto, { name: '  Off   topic ' });

    expect(validateSync(dto)).toEqual([]);
    expect(dto.name).toBe('Off topic');
  });

  it.each([undefined, 5, '', '  ', '!!!', 'a'.repeat(33)])(
    'refuses the name "%s"',
    (name) => {
      expect(
        validateSync(plainToInstance(ChannelRenameDto, { name })),
      ).toHaveLength(1);
    },
  );
});
