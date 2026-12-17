import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { Observable } from 'rxjs';

import {
  Bot,
  Channel,
  CreatedWebhook,
  Webhook,
  WebhookDraft,
} from '@chatjar/infra';

const WEBHOOKS_URL = '/api/webhooks';

@Injectable({ providedIn: 'root' })
export class WebhookService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<Webhook[]> {
    return this.http.get<Webhook[]>(WEBHOOKS_URL);
  }

  getChannels(): Observable<Channel[]> {
    return this.http.get<Channel[]>('/api/channels');
  }

  getBots(): Observable<Bot[]> {
    return this.http.get<Bot[]>('/api/bots');
  }

  create(draft: WebhookDraft): Observable<CreatedWebhook> {
    return this.http.post<CreatedWebhook>(WEBHOOKS_URL, draft);
  }

  test(id: string): Observable<void> {
    return this.http.post<void>(`${WEBHOOKS_URL}/${id}/test`, null);
  }

  enable(id: string): Observable<void> {
    return this.http.post<void>(`${WEBHOOKS_URL}/${id}/enable`, null);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${WEBHOOKS_URL}/${id}`);
  }
}
