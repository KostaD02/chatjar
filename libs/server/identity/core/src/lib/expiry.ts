import { IDENTITY_CONFIG } from './identity.constants';

export function getExpiry(): Date {
  return new Date(Date.now() + IDENTITY_CONFIG.LIFETIME_MS);
}

export function shouldRenew(expiresAt: Date): boolean {
  return (
    getExpiry().getTime() - expiresAt.getTime() > IDENTITY_CONFIG.RENEW_AFTER_MS
  );
}
