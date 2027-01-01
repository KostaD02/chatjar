import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { catchError, concat, map, of, Subject, switchMap, timer } from 'rxjs';

import { ClipboardService } from '@chatjar/client/infra/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

const FEEDBACK_MS = 2000;

type CopyState = 'copy' | 'done' | 'failed';

@Component({
  selector: 'cj-copy-code',
  imports: [TranslatePipe],
  templateUrl: './copy-code.component.html',
  styleUrl: './copy-code.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CopyCodeComponent {
  private readonly clipboard = inject(ClipboardService);

  readonly code = input.required<string>();

  readonly icons: Record<CopyState, string> = {
    copy: 'copy',
    done: 'check',
    failed: 'close',
  };
  readonly copy$ = new Subject<void>();
  readonly state = toSignal<CopyState, CopyState>(
    this.copy$.pipe(
      switchMap(() =>
        this.clipboard.copy(this.code().replace(/\n$/, '')).pipe(
          map((): CopyState => 'done'),
          catchError(() => of<CopyState>('failed')),
        ),
      ),
      switchMap((state) =>
        concat(
          of(state),
          timer(FEEDBACK_MS).pipe(map((): CopyState => 'copy')),
        ),
      ),
    ),
    { initialValue: 'copy' },
  );
}
