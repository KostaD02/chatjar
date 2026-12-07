const DAY_MS = 24 * 60 * 60 * 1000;

export const IDENTITY_CONFIG = {
  GUEST_COOKIE: 'chatjar_guest',
  SESSION_COOKIE: 'chatjar_session',
  LIFETIME_MS: 30 * DAY_MS,
  RENEW_AFTER_MS: DAY_MS,
  NICKNAME_ATTEMPTS: 5,
  PASSWORD_ATTEMPTS_PER_MINUTE: 10,
  FIRST_ADMIN_USERNAME: 'admin',
} as const;
