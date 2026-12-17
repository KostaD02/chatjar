import { Route } from '@angular/router';

import {
  actorGuard,
  adminGuard,
  userGuard,
} from '@chatjar/client/identity/data-access';

export const appRoutes: Route[] = [
  {
    path: 'chat',
    canActivate: [actorGuard],
    loadChildren: () =>
      import('@chatjar/client/chat/feature').then((m) => m.chatRoutes),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadChildren: () =>
      import('@chatjar/client/admin/feature').then((m) => m.adminRoutes),
  },
  {
    path: 'account/bots',
    canActivate: [userGuard],
    loadChildren: () =>
      import('@chatjar/client/bots/feature').then((m) => m.botsRoutes),
  },
  {
    path: 'account/webhooks',
    canActivate: [userGuard],
    loadChildren: () =>
      import('@chatjar/client/webhooks/feature').then((m) => m.webhooksRoutes),
  },
  {
    path: '',
    loadChildren: () =>
      import('@chatjar/client/identity/feature').then((m) => m.identityRoutes),
  },
  { path: '**', redirectTo: '' },
];
