import { Routes } from '@angular/router';

import { AdminComponent } from './admin.component';
import { RestrictionsComponent } from './restrictions/restrictions.component';
import { UsersComponent } from './users/users.component';

export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminComponent,
    children: [
      { path: '', component: UsersComponent },
      { path: 'restrictions', component: RestrictionsComponent },
    ],
  },
];
