export const GATEWAY_CONFIG = {
  MAX_FRAME_BYTES: 32 * 1024,
  MAX_BUFFERED_BYTES: 1024 * 1024,
  MAX_PENDING_FRAMES: 100,
  MAX_SOCKETS_PER_ACTOR: 20,
  PRESENCE_DELAY_MS: 500,
  SESSION_CHECK_MS: 60_000,
} as const;

export const CloseCodes = {
  PolicyViolation: 1008,
  InternalError: 1011,
  TryAgainLater: 1013,
} as const;
