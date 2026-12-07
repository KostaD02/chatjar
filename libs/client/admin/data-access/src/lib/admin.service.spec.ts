import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AdminService } from './admin.service';

const setup = () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });

  return {
    service: TestBed.inject(AdminService),
    http: TestBed.inject(HttpTestingController),
  };
};

describe('AdminService', () => {
  it('asks for the page after the last user', () => {
    const { service, http } = setup();

    service.getUsers('nino').subscribe();
    service.getUsers('nino', 'user-1').subscribe();

    expect(http.expectOne('/api/admin/users?search=nino')).toBeDefined();
    expect(
      http.expectOne('/api/admin/users?search=nino&before=user-1'),
    ).toBeDefined();
  });

  it('creates a reset link', () => {
    const { service, http } = setup();
    const tokens: string[] = [];

    service
      .createResetLink('user-1')
      .subscribe(({ token }) => tokens.push(token));
    http
      .expectOne({ method: 'POST', url: '/api/admin/users/user-1/reset-link' })
      .flush({ token: 'token' });

    expect(tokens).toEqual(['token']);
  });
});
