const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

// * The random part keeps clients from all coming back at once after a restart
export function getRetryDelay(attempt: number): number {
  const delay = Math.min(BASE_DELAY_MS * 2 ** (attempt - 1), MAX_DELAY_MS);

  return delay * (0.5 + Math.random() / 2);
}
