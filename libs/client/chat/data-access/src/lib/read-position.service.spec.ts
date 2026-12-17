import { TestBed } from '@angular/core/testing';

import { Channel } from '@chatjar/infra';

import { ReadPositionService } from './read-position.service';

const buildChannel = (id: string, lastSeq: number) =>
  ({ id, lastSeq }) as Channel;

const setup = (stored?: string) => {
  localStorage.clear();

  if (stored) {
    localStorage.setItem('read-positions', stored);
  }

  return TestBed.inject(ReadPositionService);
};

describe('ReadPositionService', () => {
  it.each([undefined, 'broken'])(
    'counts everything as read on the first visit (%s)',
    (stored) => {
      const service = setup(stored);

      service.sync([buildChannel('main', 5)]);

      expect(service.isUnread(buildChannel('main', 5))).toBe(false);
      expect(service.isUnread(buildChannel('main', 6))).toBe(true);
    },
  );

  it('knows what is new since the last visit', () => {
    const service = setup('{"main":5,"deleted":9}');

    service.sync([buildChannel('main', 6), buildChannel('random', 1)]);

    expect(service.isUnread(buildChannel('main', 6))).toBe(true);
    expect(service.isUnread(buildChannel('random', 1))).toBe(true);
    expect(localStorage.getItem('read-positions')).toBe(
      '{"main":5,"random":0}',
    );
  });

  it('remembers what was read, also by another tab', () => {
    const service = setup('{"main":5}');
    localStorage.setItem('read-positions', '{"main":5,"random":3}');

    service.markRead(buildChannel('main', 6));

    expect(service.isUnread(buildChannel('main', 6))).toBe(false);
    expect(localStorage.getItem('read-positions')).toBe(
      '{"main":6,"random":3}',
    );
  });
});
