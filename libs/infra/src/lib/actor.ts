export type ActorKind = 'guest' | 'user' | 'bot';

export interface ActorRef {
  kind: ActorKind;
  id: string;
  name: string;
}

export interface Ban {
  expiresAt: string | null;
}

export interface Identity {
  actor: ActorRef | null;
  needsSetup: boolean;
  isAdmin: boolean;
  ban: Ban | null;
  allowsGuests: boolean;
}

export interface Credentials {
  username: string;
  password: string;
}

export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
}

export interface PasswordReset {
  token: string;
  password: string;
}

export type ResetLink = Pick<PasswordReset, 'token'>;

// * Guest nicknames always have hyphens, so a username can never look like one
export const USERNAME_PATTERN = /^[a-z][a-z0-9_]{2,19}$/;

export const ACCOUNT_LIMITS = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
  RESET_LINK_HOURS: 24,
} as const;
