import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ReceivedMessage, Report } from '@chatjar/infra';

import { AdminService } from './admin.service';

const setup = () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });

  return {
    service: TestBed.inject(AdminService),
    http: TestBed.inject(HttpTestingController),
  };
};

describe('AdminService', () => {
  it('asks for the page after the last user', () => {
    const { service, http } = setup();

    service.getUsers('nino').subscribe();
    service.getUsers('nino', 'user-1').subscribe();

    expect(http.expectOne('/api/admin/users?search=nino')).toBeDefined();
    expect(
      http.expectOne('/api/admin/users?search=nino&before=user-1'),
    ).toBeDefined();
  });

  it('restricts, lifts and deletes', () => {
    const { service, http } = setup();
    const draft = { type: 'mute', minutes: 10 } as const;

    service.restrict('actor-1', draft).subscribe();
    service.lift('actor-2').subscribe();
    service.deleteMessage('message-1').subscribe();
    const { request } = http.expectOne({
      method: 'PUT',
      url: '/api/admin/restrictions/actor-1',
    });

    expect(request.body).toEqual(draft);
    expect(
      http.expectOne({
        method: 'DELETE',
        url: '/api/admin/restrictions/actor-2',
      }),
    ).toBeDefined();
    expect(
      http.expectOne({
        method: 'DELETE',
        url: '/api/admin/messages/message-1',
      }),
    ).toBeDefined();
  });

  it('turns unknown kinds in reports into unsupported messages', () => {
    const { service, http } = setup();
    const reports: Report<ReceivedMessage>[] = [];
    const items = [{ id: 'report-1', message: { kind: 'poll' }, entries: [] }];

    service
      .getReports('report-2')
      .subscribe(({ items }) => reports.push(...items));
    http
      .expectOne('/api/admin/reports?before=report-2')
      .flush({ items, hasMore: false });

    expect(reports[0].message).toMatchObject({
      kind: 'unsupported',
      originalKind: 'poll',
    });
  });

  it('counts and resolves reports', () => {
    const { service, http } = setup();
    const counts: number[] = [];

    service.countReports().subscribe((count) => counts.push(count));
    service.resolveReport('report-1').subscribe();
    http.expectOne('/api/admin/reports/count').flush({ count: 3 });

    expect(counts).toEqual([3]);
    expect(
      http.expectOne({ method: 'DELETE', url: '/api/admin/reports/report-1' }),
    ).toBeDefined();
  });

  it('manages channels', () => {
    const { service, http } = setup();
    const url = '/api/admin/channels';
    const draft = { name: 'Random', isRestricted: true };

    const names: string[] = [];

    service
      .getRooms()
      .subscribe((rooms) => names.push(...rooms.map(({ name }) => name)));
    service.createChannel(draft).subscribe();
    service.updateChannel('channel-1', draft).subscribe();
    service.deleteChannel('channel-2').subscribe();

    http
      .expectOne('/api/channels')
      .flush([{ type: 'room', name: 'Main' }, { type: 'dm' }]);

    expect(names).toEqual(['Main']);
    expect(http.expectOne({ method: 'POST', url }).request.body).toEqual(draft);
    expect(
      http.expectOne({ method: 'PUT', url: `${url}/channel-1` }).request.body,
    ).toEqual(draft);
    expect(
      http.expectOne({ method: 'DELETE', url: `${url}/channel-2` }),
    ).toBeDefined();
  });

  it('manages channel members', () => {
    const { service, http } = setup();
    const url = '/api/admin/channels/channel-1/members';

    service.getMembers('channel-1').subscribe();
    service.addMember('channel-1', 'user-1').subscribe();
    service.removeMember('channel-1', 'user-2').subscribe();

    expect(http.expectOne({ method: 'GET', url })).toBeDefined();
    expect(
      http.expectOne({ method: 'PUT', url: `${url}/user-1` }),
    ).toBeDefined();
    expect(
      http.expectOne({ method: 'DELETE', url: `${url}/user-2` }),
    ).toBeDefined();
  });

  it('finds accounts and owners of bots', () => {
    const { service, http } = setup();

    service.searchAccounts('nino').subscribe();
    service.getBotOwner('bot-1').subscribe();

    expect(http.expectOne('/api/admin/accounts?search=nino')).toBeDefined();
    expect(http.expectOne('/api/admin/bots/bot-1/owner')).toBeDefined();
  });

  it('creates a reset link', () => {
    const { service, http } = setup();
    const tokens: string[] = [];

    service
      .createResetLink('user-1')
      .subscribe(({ token }) => tokens.push(token));
    http
      .expectOne({ method: 'POST', url: '/api/admin/users/user-1/reset-link' })
      .flush({ token: 'token' });

    expect(tokens).toEqual(['token']);
  });
});
