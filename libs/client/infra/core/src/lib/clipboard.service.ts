import { DOCUMENT, inject, Injectable } from '@angular/core';

import { defer, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ClipboardService {
  private readonly window = inject(DOCUMENT).defaultView as Window;

  // * Browsers only allow copying over HTTPS or on localhost
  readonly isAvailable = !!this.window.navigator.clipboard;

  copy(text: string): Observable<void> {
    return defer(() => this.window.navigator.clipboard.writeText(text));
  }
}
