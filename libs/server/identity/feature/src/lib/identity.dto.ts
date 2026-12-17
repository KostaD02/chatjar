import { applyDecorators } from '@nestjs/common';

import { Transform } from 'class-transformer';
import { Length, Matches, MaxLength } from 'class-validator';

import {
  ACCOUNT_LIMITS,
  Credentials,
  IdentityExceptionKeys,
  PasswordChange,
  PasswordReset,
  USERNAME_PATTERN,
} from '@chatjar/infra';

export const IsUsername = () =>
  applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    Matches(USERNAME_PATTERN, {
      message: IdentityExceptionKeys.InvalidUsername,
    }),
  );

const IsNewPassword = () =>
  Length(
    ACCOUNT_LIMITS.PASSWORD_MIN_LENGTH,
    ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH,
    { message: IdentityExceptionKeys.InvalidPassword },
  );

export class SignInDto implements Credentials {
  @IsUsername()
  username!: string;

  @MaxLength(ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH, {
    message: IdentityExceptionKeys.WrongCredentials,
  })
  password!: string;
}

export class NewCredentialsDto implements Credentials {
  @IsUsername()
  username!: string;

  @IsNewPassword()
  password!: string;
}

export class PasswordChangeDto implements PasswordChange {
  @MaxLength(ACCOUNT_LIMITS.PASSWORD_MAX_LENGTH, {
    message: IdentityExceptionKeys.WrongPassword,
  })
  currentPassword!: string;

  @IsNewPassword()
  newPassword!: string;
}

export class PasswordResetDto implements PasswordReset {
  @Matches(/^[\w-]{43}$/, { message: IdentityExceptionKeys.InvalidResetLink })
  token!: string;

  @IsNewPassword()
  password!: string;
}
