import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { BotDraft } from '@chatjar/infra';

import { BotService } from './bot.service';

const DRAFT: BotDraft = { name: 'echo_bot', scopes: ['messages:read'] };

describe('BotService', () => {
  it('manages bots', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(BotService);
    const http = TestBed.inject(HttpTestingController);
    const url = '/api/bots';

    service.getAll().subscribe();
    service.create(DRAFT).subscribe();
    service.update('bot-1', { scopes: DRAFT.scopes }).subscribe();
    service.replaceKey('bot-1').subscribe();
    service.delete('bot-2').subscribe();

    expect(http.expectOne({ method: 'GET', url })).toBeDefined();
    expect(http.expectOne({ method: 'POST', url }).request.body).toEqual(DRAFT);
    expect(
      http.expectOne({ method: 'PATCH', url: `${url}/bot-1` }).request.body,
    ).toEqual({ scopes: DRAFT.scopes });
    expect(
      http.expectOne({ method: 'POST', url: `${url}/bot-1/key` }),
    ).toBeDefined();
    expect(
      http.expectOne({ method: 'DELETE', url: `${url}/bot-2` }),
    ).toBeDefined();
  });
});
