import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import { NavigationError, Router } from '@angular/router';

import { catchError, EMPTY, tap } from 'rxjs';

// * After an update, the files of other pages have new names and an open tab can't find them
export function reloadOnFailedNavigation({ url }: NavigationError): void {
  const location = inject(DOCUMENT).location;

  // * The first page just came from the server, so loading it again won't help
  if (!inject(Router).navigated) {
    return;
  }

  // * Without a connection, a reload would lose the page that still works
  inject(HttpClient)
    .head(url, { responseType: 'text' })
    .pipe(
      tap(() => location.assign(url)),
      catchError(() => EMPTY),
    )
    .subscribe();
}
