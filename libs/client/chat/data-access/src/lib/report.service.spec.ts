import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ReportService } from './report.service';

describe('ReportService', () => {
  it('reports a message', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    TestBed.inject(ReportService)
      .report('message-1', { reason: 'spam' })
      .subscribe();
    const { request } = TestBed.inject(HttpTestingController).expectOne({
      method: 'POST',
      url: '/api/messages/message-1/reports',
    });

    expect(request.body).toEqual({ reason: 'spam' });
  });
});
