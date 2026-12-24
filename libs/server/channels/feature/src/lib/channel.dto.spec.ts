import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { ChannelDraftDto, ChannelUpdateDto } from './channel.dto';

describe('ChannelUpdateDto', () => {
  it('cleans up spaces in the name', () => {
    const dto = plainToInstance(ChannelUpdateDto, { name: '  Off   topic ' });

    expect(validateSync(dto)).toEqual([]);
    expect(dto.name).toBe('Off topic');
  });

  it.each([undefined, 5, '', '  ', '!!!', 'a'.repeat(33)])(
    'refuses the name "%s"',
    (name) => {
      expect(
        validateSync(plainToInstance(ChannelUpdateDto, { name })),
      ).toHaveLength(1);
    },
  );

  it('changes access only when asked', () => {
    const update = (isRestricted: unknown) =>
      validateSync(
        plainToInstance(ChannelUpdateDto, { name: 'Team', isRestricted }),
      );
    const draft = (isRestricted: unknown) =>
      validateSync(
        plainToInstance(ChannelDraftDto, { name: 'Team', isRestricted }),
      );

    expect(update(undefined)).toEqual([]);
    expect(update(true)).toEqual([]);
    expect(update('yes')).toHaveLength(1);
    expect(draft(undefined)).toHaveLength(1);
  });
});
