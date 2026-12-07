import { provideHttpClient } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';

import { forkJoin } from 'rxjs';

import { I18nService } from '@chatjar/client/i18n/data-access';
import { IdentityService } from '@chatjar/client/identity/data-access';

import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideHttpClient(),
    provideAppInitializer(() =>
      forkJoin([inject(I18nService).load(), inject(IdentityService).load()]),
    ),
  ],
};
