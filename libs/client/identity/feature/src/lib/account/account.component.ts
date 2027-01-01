import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { ACCOUNT_LIMITS, PasswordChange } from '@chatjar/infra';

import { PasswordToggleComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ACCOUNT_NAVIGATION } from '@chatjar/client/header/core';
import { SectionComponent } from '@chatjar/client/header/ui';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

@Component({
  selector: 'cj-account',
  imports: [
    PasswordToggleComponent,
    ReactiveFormsModule,
    SectionComponent,
    TranslatePipe,
  ],
  templateUrl: './account.component.html',
  styleUrl: '../account-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountComponent {
  private readonly fb = inject(FormBuilder);
  private readonly identityService = inject(IdentityService);

  readonly navigation = ACCOUNT_NAVIGATION;
  readonly actor = this.identityService.actor;
  readonly isPending = signal(false);
  readonly isSaved = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: [
      '',
      [
        Validators.required,
        Validators.minLength(ACCOUNT_LIMITS.PASSWORD_MIN_LENGTH),
        Validators.maxLength(ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH),
      ],
    ],
  });

  isInvalid(name: keyof PasswordChange): boolean {
    const { invalid, touched } = this.form.controls[name];

    return invalid && touched;
  }

  submit(): void {
    if (this.form.invalid || this.isPending()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isPending.set(true);
    this.isSaved.set(false);
    this.errorKey.set(null);

    this.identityService
      .changePassword(this.form.getRawValue())
      .pipe(
        tap(() => {
          this.form.reset();
          this.isSaved.set(true);
        }),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
