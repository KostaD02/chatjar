import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    pathMatch: 'full',
    loadChildren: () =>
      import('@chatjar/client/identity/feature').then((m) => m.identityRoutes),
  },
  { path: '**', redirectTo: '' },
];
