import { FormControl } from '@angular/forms';

import { usernameValidator } from './username.validator';

describe('usernameValidator', () => {
  it.each(['nino', ' Nino_99 '])('accepts "%s"', (value) => {
    expect(usernameValidator(new FormControl(value))).toBeNull();
  });

  it.each(['', 'ab', '9lives', 'quiet-otter-4821', 'ნინო'])(
    'refuses "%s"',
    (value) => {
      expect(usernameValidator(new FormControl(value))).toEqual({
        username: true,
      });
    },
  );
});
