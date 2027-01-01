import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { catchError, EMPTY, finalize, tap } from 'rxjs';

import { ApiScope, Bot } from '@chatjar/infra';

import { DialogComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { BotService } from '@chatjar/client/bots/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { ScopePickerComponent } from '../scope-picker/scope-picker.component';

@Component({
  selector: 'cj-bot-dialog',
  imports: [DialogComponent, ScopePickerComponent, TranslatePipe],
  templateUrl: './bot-dialog.component.html',
  styleUrl: './bot-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BotDialogComponent {
  private readonly botService = inject(BotService);

  readonly bot = input.required<Bot>();

  readonly saved = output<void>();
  readonly closed = output<void>();

  readonly scopes = linkedSignal<readonly ApiScope[]>(() => this.bot().scopes);
  readonly isPending = signal(false);
  readonly errorKey = signal<string | null>(null);

  save(): void {
    this.isPending.set(true);
    this.errorKey.set(null);

    this.botService
      .update(this.bot().id, { scopes: [...this.scopes()] })
      .pipe(
        tap(() => {
          this.saved.emit();
          this.closed.emit();
        }),
        catchError((error: unknown) => {
          this.errorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
