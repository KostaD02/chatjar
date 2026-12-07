import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, Observable } from 'rxjs';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

@Component({
  selector: 'cj-welcome',
  imports: [TranslatePipe],
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeComponent {
  private readonly identityService = inject(IdentityService);

  readonly actor = this.identityService.actor;
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  join(): void {
    this.run(this.identityService.joinAsGuest());
  }

  leave(): void {
    this.run(this.identityService.leave());
  }

  private run(action: Observable<unknown>): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    action
      .pipe(
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
