import { DOCUMENT, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { EMPTY, fromEvent, map } from 'rxjs';

const MOBILE_QUERY = '(max-width: 768px)';

@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly query =
    inject(DOCUMENT).defaultView?.matchMedia?.(MOBILE_QUERY);

  readonly isMobileView = toSignal(
    (this.query
      ? fromEvent<MediaQueryListEvent>(this.query, 'change')
      : EMPTY
    ).pipe(map(({ matches }) => matches)),
    { initialValue: !!this.query?.matches },
  );
}
