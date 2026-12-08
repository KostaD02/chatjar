import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import { ReportDraft } from '@chatjar/infra';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);

  report(messageId: string, draft: ReportDraft): Observable<void> {
    return this.http.post<void>(`/api/messages/${messageId}/reports`, draft);
  }
}
