const DAY_MS = 24 * 60 * 60 * 1000;

export const GUEST_CONFIG = {
  COOKIE: 'chatjar_guest',
  LIFETIME_MS: 30 * DAY_MS,
  RENEW_AFTER_MS: DAY_MS,
  NICKNAME_ATTEMPTS: 5,
} as const;
