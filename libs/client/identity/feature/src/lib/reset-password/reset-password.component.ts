import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { catchError, EMPTY, finalize, switchMap } from 'rxjs';

import { ACCOUNT_LIMITS } from '@chatjar/infra';

import { PasswordToggleComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

@Component({
  selector: 'cj-reset-password',
  imports: [PasswordToggleComponent, ReactiveFormsModule, TranslatePipe],
  templateUrl: './reset-password.component.html',
  styleUrl: '../account-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordComponent {
  private readonly identityService = inject(IdentityService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly actor = this.identityService.actor;
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(ACCOUNT_LIMITS.PASSWORD_MIN_LENGTH),
        Validators.maxLength(ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH),
      ],
    ],
  });

  isInvalid(): boolean {
    return this.form.invalid && this.form.touched;
  }

  submit(): void {
    if (this.form.invalid || this.isPending()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isPending.set(true);
    this.errorKey.set(null);

    this.identityService
      .resetPassword({
        token: this.route.snapshot.fragment ?? '',
        ...this.form.getRawValue(),
      })
      .pipe(
        switchMap(() => this.router.navigateByUrl('/', { replaceUrl: true })),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
