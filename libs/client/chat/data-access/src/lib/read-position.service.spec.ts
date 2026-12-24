import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ActorRef, Channel } from '@chatjar/infra';

import { ReadPositionService } from './read-position.service';

const GUEST: ActorRef = { kind: 'guest', id: 'guest-1', name: 'quiet-otter' };
const USER: ActorRef = { kind: 'user', id: 'user-1', name: 'nino' };
const POSITIONS_URL = '/api/read-positions';

const buildChannel = (
  id: string,
  lastSeq: number,
  type: Channel['type'] = 'room',
) => ({ id, type, lastSeq }) as Channel;

const setup = (stored?: string) => {
  localStorage.clear();

  if (stored) {
    localStorage.setItem('read-positions', stored);
  }

  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });

  return {
    service: TestBed.inject(ReadPositionService),
    http: TestBed.inject(HttpTestingController),
  };
};

const setupAccount = (saved: Record<string, number> = { main: 5 }) => {
  const context = setup();

  context.service.sync([buildChannel('main', 6)], USER);
  context.http.expectOne(POSITIONS_URL).flush(saved);

  return context;
};

describe('ReadPositionService', () => {
  describe('for guests', () => {
    it.each([undefined, 'broken'])(
      'counts everything as read on the first visit (%s)',
      (stored) => {
        const { service } = setup(stored);

        service.sync([buildChannel('main', 5)], GUEST);

        expect(service.isUnread(buildChannel('main', 5))).toBe(false);
        expect(service.isUnread(buildChannel('main', 6))).toBe(true);
      },
    );

    it('never counts a DM as read before it was opened', () => {
      const { service } = setup();

      service.sync([buildChannel('nino', 1, 'dm')], GUEST);

      expect(service.isUnread(buildChannel('nino', 1, 'dm'))).toBe(true);
    });

    it('knows what is new since the last visit', () => {
      const { service, http } = setup('{"main":5,"hidden":9}');

      service.sync([buildChannel('main', 6), buildChannel('random', 1)], GUEST);

      expect(service.isUnread(buildChannel('main', 6))).toBe(true);
      expect(service.isUnread(buildChannel('random', 1))).toBe(true);
      expect(localStorage.getItem('read-positions')).toBe(
        '{"main":5,"hidden":9,"random":0}',
      );
      http.expectNone(POSITIONS_URL);
    });

    it('counts own messages as read, unless something before them is unread', () => {
      const { service } = setup('{"main":5,"random":3}');

      service.sync([], GUEST);
      service.markSent('main', 6);
      service.markSent('random', 5);

      expect(service.isUnread({ id: 'main', lastSeq: 6 })).toBe(false);
      expect(service.isUnread({ id: 'random', lastSeq: 5 })).toBe(true);
    });

    it('notices right away when another tab reads something', () => {
      const { service } = setup('{"main":5}');
      service.sync([], GUEST);
      localStorage.setItem('read-positions', '{"main":6}');

      window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));

      expect(service.isUnread({ id: 'main', lastSeq: 6 })).toBe(true);

      window.dispatchEvent(
        new StorageEvent('storage', { key: 'read-positions' }),
      );

      expect(service.isUnread({ id: 'main', lastSeq: 6 })).toBe(false);
    });

    it('remembers what was read, also by another tab', () => {
      const { service, http } = setup('{"main":5}');
      service.sync([], GUEST);
      localStorage.setItem('read-positions', '{"main":5,"random":3}');

      service.markRead(buildChannel('main', 6));

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);
      expect(localStorage.getItem('read-positions')).toBe(
        '{"main":6,"random":3}',
      );
      http.expectNone(() => true);
    });
  });

  describe('for accounts', () => {
    it('shows nothing as unread until the server answers', () => {
      const { service, http } = setup('{"main":0}');

      service.sync([buildChannel('main', 6)], USER);

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);

      http.expectOne(POSITIONS_URL).flush({ main: 5 });

      expect(service.isUnread(buildChannel('main', 6))).toBe(true);
      expect(service.isUnread(buildChannel('random', 1))).toBe(true);
    });

    it('saves what was read at most once a second per channel', () => {
      vi.useFakeTimers();
      const { service, http } = setupAccount({ main: 5, random: 1 });
      const saved = (id: string) =>
        http.expectOne(`${POSITIONS_URL}/${id}`).request.body;

      service.markRead(buildChannel('main', 6));
      service.markRead(buildChannel('main', 7));
      service.markRead(buildChannel('main', 8));
      service.markRead(buildChannel('random', 2));

      expect(service.isUnread(buildChannel('main', 8))).toBe(false);
      expect([saved('main'), saved('random')]).toEqual([
        { seq: 6 },
        { seq: 2 },
      ]);

      vi.advanceTimersByTime(1000);

      expect(saved('main')).toEqual({ seq: 8 });
      expect(localStorage.getItem('read-positions')).toBeNull();
      vi.useRealTimers();
    });

    it('takes what was read on another device', () => {
      const { service } = setupAccount();

      service.apply('main', 6);
      service.apply('main', 4);

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);
      expect(service.isUnread(buildChannel('main', 7))).toBe(true);
    });

    it('leaves own messages to the server', () => {
      vi.useFakeTimers();
      const { service, http } = setupAccount();

      service.markSent('main', 6);
      vi.advanceTimersByTime(1000);

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);
      http.expectNone(() => true);
      vi.useRealTimers();
    });

    it('starts over for someone else', () => {
      const { service, http } = setupAccount();

      service.sync([], { ...USER, id: 'user-2' });

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);

      http.expectOne(POSITIONS_URL).flush({});

      expect(service.isUnread(buildChannel('main', 6))).toBe(true);
    });

    it('keeps what was read while the positions were loading', () => {
      const { service, http } = setupAccount();

      service.sync([], USER);
      service.apply('main', 6);
      http.expectOne(POSITIONS_URL).flush({ main: 5 });

      expect(service.isUnread(buildChannel('main', 6))).toBe(false);
    });
  });
});
