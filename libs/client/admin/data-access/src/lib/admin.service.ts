import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import {
  Page,
  ResetLink,
  Restriction,
  RestrictionDraft,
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

  deleteMessage(messageId: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_URL}/messages/${messageId}`);
  }
}
