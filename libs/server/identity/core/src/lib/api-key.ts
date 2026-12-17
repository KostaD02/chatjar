import { IncomingHttpHeaders } from 'node:http';

export function readApiKey({
  authorization,
}: IncomingHttpHeaders): string | null {
  return /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1] ?? null;
}
