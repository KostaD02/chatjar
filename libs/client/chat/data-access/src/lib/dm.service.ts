import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import { DmChannel, DmDraft } from '@chatjar/infra';

@Injectable({ providedIn: 'root' })
export class DmService {
  private readonly http = inject(HttpClient);

  open(draft: DmDraft): Observable<DmChannel> {
    return this.http.post<DmChannel>('/api/dms', draft);
  }

  block(channelId: string): Observable<void> {
    return this.http.put<void>(`/api/dms/${channelId}/block`, null);
  }

  unblock(channelId: string): Observable<void> {
    return this.http.delete<void>(`/api/dms/${channelId}/block`);
  }

  hide(channelId: string): Observable<void> {
    return this.http.put<void>(`/api/dms/${channelId}/hide`, null);
  }
}
