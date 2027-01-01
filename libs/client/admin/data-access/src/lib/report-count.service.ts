import { inject, Injectable } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';

import { catchError, EMPTY, merge, of, Subject, switchMap, timer } from 'rxjs';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { AdminService } from './admin.service';

const CHECK_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class ReportCountService {
  private readonly adminService = inject(AdminService);
  private readonly identityService = inject(IdentityService);

  private readonly refresh$ = new Subject<void>();

  readonly count = toSignal(
    toObservable(this.identityService.isAdmin).pipe(
      switchMap((isAdmin) =>
        isAdmin
          ? merge(timer(0, CHECK_MS), this.refresh$).pipe(
              switchMap(() =>
                this.adminService.countReports().pipe(catchError(() => EMPTY)),
              ),
            )
          : of(0),
      ),
    ),
    { initialValue: 0 },
  );

  refresh(): void {
    this.refresh$.next();
  }
}
