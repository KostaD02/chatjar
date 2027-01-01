import { Injectable, signal } from '@angular/core';

import type { HLJSApi } from 'highlight.js';
import { catchError, defer, EMPTY, shareReplay, tap } from 'rxjs';

import { Highlighter } from '@chatjar/client/markdown/core';

const createHighlighter =
  (hljs: HLJSApi): Highlighter =>
  (code, language) =>
    hljs.getLanguage(language)
      ? hljs.highlight(code, { language }).value
      : hljs.highlightAuto(code).value;

@Injectable({ providedIn: 'root' })
export class HighlightService {
  private readonly _highlighter = signal<Highlighter | null>(null);

  readonly highlighter = this._highlighter.asReadonly();

  private readonly loaded$ = defer(
    () => import('highlight.js/lib/common'),
  ).pipe(
    tap(({ default: hljs }) => this._highlighter.set(createHighlighter(hljs))),
    catchError(() => EMPTY),
    shareReplay(1),
  );

  load(): void {
    this.loaded$.subscribe();
  }
}
