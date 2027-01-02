import { HttpErrorResponse } from '@angular/common/http';

import { CommonExceptionKeys, ExceptionStatusKeys } from '@chatjar/infra';

import {
  extractErrorKey,
  KeyedError,
  NETWORK_ERROR_KEY,
} from './http-error.util';

describe('extractErrorKey', () => {
  it('returns the first key sent by the server', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errorKeys: [CommonExceptionKeys.InvalidValue] },
    });

    expect(extractErrorKey(error)).toBe(CommonExceptionKeys.InvalidValue);
  });

  it('returns the key of an error from the client itself', () => {
    const error = new KeyedError(ExceptionStatusKeys.PayloadTooLarge);

    expect(extractErrorKey(error)).toBe(ExceptionStatusKeys.PayloadTooLarge);
  });

  it('returns the network key when the server is unreachable', () => {
    const error = new HttpErrorResponse({ status: 0 });

    expect(extractErrorKey(error)).toBe(NETWORK_ERROR_KEY);
  });

  it.each([
    [
      'a proxy error page',
      new HttpErrorResponse({ status: 502, error: '<h1>' }),
    ],
    ['an empty body', new HttpErrorResponse({ status: 500 })],
    ['a non-HTTP error', new Error('boom')],
  ])('falls back to the internal error key for %s', (_, error) => {
    expect(extractErrorKey(error)).toBe(
      ExceptionStatusKeys.InternalServerError,
    );
  });
});
