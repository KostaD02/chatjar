import { Routes } from '@angular/router';

import { AdminComponent } from './admin.component';
import { ReportsComponent } from './reports/reports.component';
import { RestrictionsComponent } from './restrictions/restrictions.component';
import { UsersComponent } from './users/users.component';

export const adminRoutes: Routes = [
  {
    path: '',
    component: AdminComponent,
    children: [
      { path: '', component: UsersComponent },
      { path: 'reports', component: ReportsComponent },
      { path: 'restrictions', component: RestrictionsComponent },
    ],
  },
];
