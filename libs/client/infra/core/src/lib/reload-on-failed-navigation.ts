import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { NavigationError, Router } from '@angular/router';

import { catchError, EMPTY, tap } from 'rxjs';

// * After an update, the files of other pages have new names and an open tab can't find them
export function reloadOnFailedNavigation({ url }: NavigationError): void {
  const location = inject(DOCUMENT).location;

  if (!inject(Router).navigated) {
    return;
  }

  inject(HttpClient)
    .head(url, { responseType: 'text' })
    .pipe(
      tap(() => location.assign(url)),
      catchError(() => EMPTY),
    )
    .subscribe();
}
