import { Route } from '@angular/router';

import { actorGuard, visitorGuard } from '@chatjar/client/identity/data-access';

export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [visitorGuard],
    loadChildren: () =>
      import('@chatjar/client/identity/feature').then((m) => m.identityRoutes),
  },
  {
    path: 'chat',
    canActivate: [actorGuard],
    loadChildren: () =>
      import('@chatjar/client/chat/feature').then((m) => m.chatRoutes),
  },
  { path: '**', redirectTo: '' },
];
