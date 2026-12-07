import { IncomingHttpHeaders } from 'node:http';

export function isSameOrigin(headers: IncomingHttpHeaders): boolean {
  const fetchSite = headers['sec-fetch-site'];

  if (fetchSite) {
    return fetchSite === 'same-origin' || fetchSite === 'none';
  }

  const { origin, host } = headers;

  // * Only browsers send Origin, so scripts and bots pass
  return !origin || (URL.canParse(origin) && new URL(origin).host === host);
}
