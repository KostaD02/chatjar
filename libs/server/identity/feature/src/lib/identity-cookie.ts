import { IncomingMessage } from 'node:http';

import { parseCookie } from 'cookie';
import type { CookieOptions, Response } from 'express';

import { IDENTITY_CONFIG } from '@chatjar/server/identity/core';

type IdentityCookie =
  | typeof IDENTITY_CONFIG.GUEST_COOKIE
  | typeof IDENTITY_CONFIG.SESSION_COOKIE;

const getOptions = ({ req }: Response): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: req.secure,
});

export function readCookie(
  { headers }: IncomingMessage,
  name: IdentityCookie,
): string | undefined {
  return parseCookie(headers.cookie ?? '')[name];
}

export function setCookie(
  response: Response,
  name: IdentityCookie,
  token: string,
): void {
  response.cookie(name, token, {
    ...getOptions(response),
    maxAge: IDENTITY_CONFIG.LIFETIME_MS,
  });
}

export function clearCookie(response: Response, name: IdentityCookie): void {
  response.clearCookie(name, getOptions(response));
}
