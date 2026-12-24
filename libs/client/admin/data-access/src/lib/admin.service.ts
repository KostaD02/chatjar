import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { map, Observable } from 'rxjs';

import {
  ActorRef,
  Channel,
  ChannelDraft,
  ChannelUpdate,
  Page,
  parseMessage,
  ReceivedMessage,
  Report,
  ReportCount,
  ResetLink,
  RoomChannel,
  Restriction,
  RestrictionDraft,
  UnparsedMessage,
  UserSummary,
} from '@chatjar/infra';

const ADMIN_URL = '/api/admin';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  getUsers(search: string, before?: string): Observable<Page<UserSummary>> {
    return this.http.get<Page<UserSummary>>(`${ADMIN_URL}/users`, {
      params: { search, ...(before && { before }) },
    });
  }

  searchAccounts(search: string): Observable<ActorRef[]> {
    return this.http.get<ActorRef[]>(`${ADMIN_URL}/accounts`, {
      params: { search },
    });
  }

  getBotOwner(botId: string): Observable<ActorRef> {
    return this.http.get<ActorRef>(`${ADMIN_URL}/bots/${botId}/owner`);
  }

  createResetLink(userId: string): Observable<ResetLink> {
    return this.http.post<ResetLink>(
      `${ADMIN_URL}/users/${userId}/reset-link`,
      null,
    );
  }

  getRestrictions(before?: string): Observable<Page<Restriction>> {
    return this.http.get<Page<Restriction>>(`${ADMIN_URL}/restrictions`, {
      params: before ? { before } : {},
    });
  }

  restrict(actorId: string, draft: RestrictionDraft): Observable<void> {
    return this.http.put<void>(`${ADMIN_URL}/restrictions/${actorId}`, draft);
  }

  lift(actorId: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_URL}/restrictions/${actorId}`);
  }

  getReports(before?: string): Observable<Page<Report<ReceivedMessage>>> {
    return this.http
      .get<Page<Report<UnparsedMessage>>>(`${ADMIN_URL}/reports`, {
        params: before ? { before } : {},
      })
      .pipe(
        map(({ items, hasMore }) => ({
          items: items.map((report) => ({
            ...report,
            message: parseMessage(report.message),
          })),
          hasMore,
        })),
      );
  }

  countReports(): Observable<number> {
    return this.http
      .get<ReportCount>(`${ADMIN_URL}/reports/count`)
      .pipe(map(({ count }) => count));
  }

  resolveReport(reportId: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_URL}/reports/${reportId}`);
  }

  getRooms(): Observable<RoomChannel[]> {
    return this.http
      .get<Channel[]>('/api/channels')
      .pipe(
        map((channels) =>
          channels.filter((channel) => channel.type === 'room'),
        ),
      );
  }

  createChannel(draft: ChannelDraft): Observable<RoomChannel> {
    return this.http.post<RoomChannel>(`${ADMIN_URL}/channels`, draft);
  }

  updateChannel(
    channelId: string,
    update: ChannelUpdate,
  ): Observable<RoomChannel> {
    return this.http.put<RoomChannel>(
      `${ADMIN_URL}/channels/${channelId}`,
      update,
    );
  }

  deleteChannel(channelId: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_URL}/channels/${channelId}`);
  }

  getMembers(channelId: string): Observable<ActorRef[]> {
    return this.http.get<ActorRef[]>(
      `${ADMIN_URL}/channels/${channelId}/members`,
    );
  }

  addMember(channelId: string, userId: string): Observable<void> {
    return this.http.put<void>(
      `${ADMIN_URL}/channels/${channelId}/members/${userId}`,
      null,
    );
  }

  removeMember(channelId: string, userId: string): Observable<void> {
    return this.http.delete<void>(
      `${ADMIN_URL}/channels/${channelId}/members/${userId}`,
    );
  }

  deleteMessage(messageId: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_URL}/messages/${messageId}`);
  }
}
