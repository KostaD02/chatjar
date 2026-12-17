import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';

import { ChatComponent } from './chat.component';

// * One route for all channels, so switching keeps the component and its socket
export function matchChannel(segments: UrlSegment[]): UrlMatchResult | null {
  const [channelId, ...rest] = segments;

  return rest.length
    ? null
    : { consumed: segments, posParams: channelId ? { channelId } : {} };
}

export const chatRoutes: Routes = [
  { matcher: matchChannel, component: ChatComponent },
];
