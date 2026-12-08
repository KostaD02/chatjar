import { ReceivedMessage } from '@chatjar/infra';

import { isContinuedBy, mergeMessages } from './merge-messages';

const build = (...seqs: number[]) =>
  seqs.map((seq) => ({ seq }) as ReceivedMessage);

describe('mergeMessages', () => {
  it('sorts by sequence number and drops duplicates', () => {
    expect(mergeMessages(build(3, 4), build(1, 3, 2))).toEqual(
      build(1, 2, 3, 4),
    );
  });
});

describe('isContinuedBy', () => {
  it.each([
    ['overlapping', [4, 5, 6], true],
    ['adjacent', [6, 7], true],
    ['empty', [], false],
    ['later', [8, 9], false],
  ])('checks an %s page', (_, page, expected) => {
    expect(isContinuedBy(build(3, 4, 5), build(...page))).toBe(expected);
  });
});
