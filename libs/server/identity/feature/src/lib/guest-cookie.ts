import { IncomingMessage } from 'node:http';

import { parseCookie } from 'cookie';
import type { CookieOptions, Response } from 'express';

import { GUEST_CONFIG } from '@chatjar/server/identity/core';

const getOptions = ({ req }: Response): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: req.secure,
});

export function readGuestCookie({
  headers,
}: IncomingMessage): string | undefined {
  return parseCookie(headers.cookie ?? '')[GUEST_CONFIG.COOKIE];
}

export function setGuestCookie(response: Response, token: string): void {
  response.cookie(GUEST_CONFIG.COOKIE, token, {
    ...getOptions(response),
    maxAge: GUEST_CONFIG.LIFETIME_MS,
  });
}

export function clearGuestCookie(response: Response): void {
  response.clearCookie(GUEST_CONFIG.COOKIE, getOptions(response));
}
