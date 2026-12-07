import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import { ResetLink, UserPage } from '@chatjar/infra';

const USERS_URL = '/api/admin/users';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  getUsers(search: string, before?: string): Observable<UserPage> {
    return this.http.get<UserPage>(USERS_URL, {
      params: { search, ...(before && { before }) },
    });
  }

  createResetLink(userId: string): Observable<ResetLink> {
    return this.http.post<ResetLink>(`${USERS_URL}/${userId}/reset-link`, null);
  }
}
