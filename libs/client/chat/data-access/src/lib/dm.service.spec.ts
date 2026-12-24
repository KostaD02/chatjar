import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { DmService } from './dm.service';

describe('DmService', () => {
  it('opens, blocks, unblocks and hides', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(DmService);
    const http = TestBed.inject(HttpTestingController);
    const url = '/api/dms/dm-1/block';

    service.open({ username: 'nino' }).subscribe();
    service.block('dm-1').subscribe();
    service.unblock('dm-1').subscribe();
    service.hide('dm-1').subscribe();

    expect(
      http.expectOne({ method: 'POST', url: '/api/dms' }).request.body,
    ).toEqual({ username: 'nino' });
    expect(http.expectOne({ method: 'PUT', url })).toBeDefined();
    expect(http.expectOne({ method: 'DELETE', url })).toBeDefined();
    expect(
      http.expectOne({ method: 'PUT', url: '/api/dms/dm-1/hide' }),
    ).toBeDefined();
  });
});
