import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { AdminService } from './admin.service';
import { ReportCountService } from './report-count.service';

const setup = (isAdmin: boolean) => {
  vi.useFakeTimers();
  const identity = { isAdmin: signal(isAdmin) };
  const adminService = { countReports: vi.fn(() => of(2)) };

  TestBed.configureTestingModule({
    providers: [
      { provide: AdminService, useValue: adminService },
      { provide: IdentityService, useValue: identity },
    ],
  });

  const service = TestBed.inject(ReportCountService);
  const pass = (ms: number) => {
    TestBed.tick();
    vi.advanceTimersByTime(ms);
  };

  pass(0);

  return { service, adminService, identity, pass };
};

describe('ReportCountService', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps an admin up to date', () => {
    const { service, adminService, pass } = setup(true);

    expect(service.count()).toBe(2);

    adminService.countReports.mockReturnValue(of(3));
    pass(60_000);

    expect(service.count()).toBe(3);

    adminService.countReports.mockReturnValue(of(1));
    service.refresh();

    expect(service.count()).toBe(1);
  });

  it('keeps the last number when a check fails', () => {
    const { service, adminService, pass } = setup(true);

    adminService.countReports.mockReturnValue(
      throwError(() => new Error('boom')),
    );
    pass(60_000);

    expect(service.count()).toBe(2);
  });

  it('never asks for anyone else', () => {
    const { service, adminService, identity, pass } = setup(false);

    service.refresh();
    pass(60_000);

    expect(adminService.countReports).not.toHaveBeenCalled();

    identity.isAdmin.set(true);
    pass(0);
    identity.isAdmin.set(false);
    pass(0);

    expect(service.count()).toBe(0);
  });
});
