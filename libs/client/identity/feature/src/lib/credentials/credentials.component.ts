import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { catchError, EMPTY, finalize, Observable, switchMap } from 'rxjs';

import { ACCOUNT_LIMITS, Credentials, Identity } from '@chatjar/infra';

import { PasswordToggleComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { usernameValidator } from '../username.validator';

export type CredentialsMode = 'sign_in' | 'sign_up' | 'setup';

@Component({
  selector: 'cj-credentials',
  imports: [
    PasswordToggleComponent,
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './credentials.component.html',
  styleUrl: '../account-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialsComponent {
  private readonly fb = inject(FormBuilder);
  private readonly identityService = inject(IdentityService);
  private readonly router = inject(Router);

  readonly mode: CredentialsMode = inject(ActivatedRoute).snapshot.data['mode'];
  readonly isNewPassword = this.mode !== 'sign_in';
  readonly actor = this.identityService.actor;
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['', usernameValidator],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(
          this.isNewPassword ? ACCOUNT_LIMITS.PASSWORD_MIN_LENGTH : 1,
        ),
        Validators.maxLength(ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH),
      ],
    ],
  });

  isInvalid(name: keyof Credentials): boolean {
    const { invalid, touched } = this.form.controls[name];

    return invalid && touched;
  }

  submit(): void {
    if (this.form.invalid || this.isPending()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isPending.set(true);
    this.errorKey.set(null);

    this.send(this.form.getRawValue())
      .pipe(
        switchMap(() => this.router.navigateByUrl('/')),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }

  private send(credentials: Credentials): Observable<Identity> {
    switch (this.mode) {
      case 'sign_in':
        return this.identityService.signIn(credentials);
      case 'sign_up':
        return this.identityService.signUp(credentials);
      case 'setup':
        return this.identityService.setUp(credentials);
    }
  }
}
