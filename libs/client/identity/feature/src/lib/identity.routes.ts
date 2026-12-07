import { Routes } from '@angular/router';

import {
  noSetupGuard,
  setupGuard,
  signedOutGuard,
  userGuard,
  visitorGuard,
} from '@chatjar/client/identity/data-access';

import { AccountComponent } from './account/account.component';
import { CredentialsComponent } from './credentials/credentials.component';
import { ResetPasswordComponent } from './reset-password/reset-password.component';
import { WelcomeComponent } from './welcome/welcome.component';

export const identityRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [noSetupGuard, visitorGuard],
    component: WelcomeComponent,
  },
  {
    path: 'sign-in',
    canActivate: [noSetupGuard, signedOutGuard],
    component: CredentialsComponent,
    data: { mode: 'sign_in' },
  },
  {
    path: 'sign-up',
    canActivate: [noSetupGuard, signedOutGuard],
    component: CredentialsComponent,
    data: { mode: 'sign_up' },
  },
  {
    path: 'setup',
    canActivate: [setupGuard],
    component: CredentialsComponent,
    data: { mode: 'setup' },
  },
  { path: 'reset-password', component: ResetPasswordComponent },
  {
    path: 'account',
    canActivate: [userGuard],
    component: AccountComponent,
  },
];
