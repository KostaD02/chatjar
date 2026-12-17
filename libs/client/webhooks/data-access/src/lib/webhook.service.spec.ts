import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { WebhookDraft } from '@chatjar/infra';

import { WebhookService } from './webhook.service';

const DRAFT: WebhookDraft = {
  url: 'https://example.com/hook',
  events: ['message.created'],
  channelIds: [],
  botId: null,
};

describe('WebhookService', () => {
  it('manages webhooks', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(WebhookService);
    const http = TestBed.inject(HttpTestingController);
    const url = '/api/webhooks';
    const expectRequest = (method: string, path: string) =>
      http.expectOne({ method, url: path }).request;

    service.getAll().subscribe();
    service.getChannels().subscribe();
    service.getBots().subscribe();
    service.create(DRAFT).subscribe();
    service.test('hook-1').subscribe();
    service.enable('hook-2').subscribe();
    service.delete('hook-3').subscribe();

    expect(expectRequest('GET', url)).toBeDefined();
    expect(expectRequest('GET', '/api/channels')).toBeDefined();
    expect(expectRequest('GET', '/api/bots')).toBeDefined();
    expect(expectRequest('POST', url).body).toEqual(DRAFT);
    expect(expectRequest('POST', `${url}/hook-1/test`)).toBeDefined();
    expect(expectRequest('POST', `${url}/hook-2/enable`)).toBeDefined();
    expect(expectRequest('DELETE', `${url}/hook-3`)).toBeDefined();
  });
});
