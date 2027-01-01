import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import { ApiKey, Bot, BotDraft, BotUpdate, CreatedBot } from '@chatjar/infra';

const BOTS_URL = '/api/bots';

@Injectable({ providedIn: 'root' })
export class BotService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<Bot[]> {
    return this.http.get<Bot[]>(BOTS_URL);
  }

  create(draft: BotDraft): Observable<CreatedBot> {
    return this.http.post<CreatedBot>(BOTS_URL, draft);
  }

  update(botId: string, update: BotUpdate): Observable<Bot> {
    return this.http.patch<Bot>(`${BOTS_URL}/${botId}`, update);
  }

  replaceKey(botId: string): Observable<ApiKey> {
    return this.http.post<ApiKey>(`${BOTS_URL}/${botId}/key`, null);
  }

  delete(botId: string): Observable<void> {
    return this.http.delete<void>(`${BOTS_URL}/${botId}`);
  }
}
