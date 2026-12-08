import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { RestrictionDraftDto } from './moderation.dto';

const isValid = (body: object) =>
  !validateSync(plainToInstance(RestrictionDraftDto, body)).length;

describe('RestrictionDraftDto', () => {
  it.each([10, null])('accepts %s minutes', (minutes) => {
    expect(isValid({ type: 'mute', minutes })).toBe(true);
  });

  it.each([undefined, 0, 1.5, '10', 365 * 24 * 60 + 1])(
    'refuses %s minutes',
    (minutes) => {
      expect(isValid({ type: 'ban', minutes })).toBe(false);
    },
  );

  it('refuses an unknown type', () => {
    expect(isValid({ type: 'kick', minutes: 10 })).toBe(false);
  });
});
