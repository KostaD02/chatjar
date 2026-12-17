import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { ChannelDraftDto } from './channel.dto';

describe('ChannelDraftDto', () => {
  it('cleans up spaces in the name', () => {
    const dto = plainToInstance(ChannelDraftDto, { name: '  Off   topic ' });

    expect(validateSync(dto)).toEqual([]);
    expect(dto.name).toBe('Off topic');
  });

  it.each([undefined, 5, '', '  ', '!!!', 'a'.repeat(33)])(
    'refuses the name "%s"',
    (name) => {
      expect(
        validateSync(plainToInstance(ChannelDraftDto, { name })),
      ).toHaveLength(1);
    },
  );
});
