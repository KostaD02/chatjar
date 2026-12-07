import { Route } from '@angular/router';

import { actorGuard, adminGuard } from '@chatjar/client/identity/data-access';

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
    path: '',
    loadChildren: () =>
      import('@chatjar/client/identity/feature').then((m) => m.identityRoutes),
  },
  { path: '**', redirectTo: '' },
];
