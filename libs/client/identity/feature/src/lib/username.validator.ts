import { ValidatorFn } from '@angular/forms';

import { USERNAME_PATTERN } from '@chatjar/infra';

export const usernameValidator: ValidatorFn = ({ value }) =>
  USERNAME_PATTERN.test(value.trim().toLowerCase()) ? null : { username: true };
