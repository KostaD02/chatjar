import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { catchError, EMPTY, finalize, switchMap } from 'rxjs';

import { extractErrorKey } from '@chatjar/client/infra/util';

import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

@Component({
  selector: 'cj-welcome',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './welcome.component.html',
  styleUrl: './welcome.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeComponent {
  private readonly identityService = inject(IdentityService);
  private readonly locale = inject(I18nService).locale;
  private readonly router = inject(Router);

  readonly allowsGuests = this.identityService.allowsGuests;
  readonly ban = this.identityService.ban;
  readonly bannedUntil = computed(() => {
    const expiresAt = this.ban()?.expiresAt;

    return (
      expiresAt &&
      formatDate(expiresAt, this.locale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    );
  });
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  join(): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    this.identityService
      .joinAsGuest()
      .pipe(
        switchMap(() => this.router.navigateByUrl('/chat')),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
