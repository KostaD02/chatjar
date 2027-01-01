export const API_SCOPES = [
  'channels:read',
  'messages:read',
  'messages:write',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export interface Bot {
  id: string;
  name: string;
  scopes: ApiScope[];
  lastUsedAt: string | null;
  createdAt: string;
}

export type BotDraft = Pick<Bot, 'name' | 'scopes'>;
export type BotUpdate = Pick<Bot, 'scopes'>;

export interface ApiKey {
  apiKey: string;
}

export interface CreatedBot extends ApiKey {
  bot: Bot;
}

// * Usernames can't contain the word "bot", so nobody can pass for one
export const BOT_NAME_PATTERN = /^[a-z][a-z0-9_]{0,15}_bot$/;

export const BOT_LIMITS = {
  NAME_LENGTH: 20,
  PER_USER: 5,
} as const;
