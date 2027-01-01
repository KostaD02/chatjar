import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { catchError, EMPTY, finalize, Observable, tap } from 'rxjs';

import { API_SCOPES, ApiScope, Bot, BOT_LIMITS } from '@chatjar/infra';

import { CopyTextComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { BotService } from '@chatjar/client/bots/data-access';
import { ACCOUNT_NAVIGATION } from '@chatjar/client/header/core';
import { SectionComponent } from '@chatjar/client/header/ui';
import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

interface NewKey {
  name: string;
  apiKey: string;
}

@Component({
  selector: 'cj-bots',
  imports: [CopyTextComponent, SectionComponent, TranslatePipe],
  templateUrl: './bots.component.html',
  styleUrl: './bots.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BotsComponent {
  private readonly botService = inject(BotService);
  private readonly locale = inject(I18nService).locale;

  readonly navigation = ACCOUNT_NAVIGATION;
  readonly limits = BOT_LIMITS;
  readonly scopes = API_SCOPES.map((scope) => ({
    scope,
    label: `ui.bots.scopes.${scope.replace(':', '_')}`,
  }));

  readonly selectedScopes = signal<readonly ApiScope[]>(API_SCOPES);
  readonly newKey = signal<NewKey | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly isPending = signal(false);
  readonly actionErrorKey = signal<string | null>(null);

  readonly bots = rxResource({ stream: () => this.botService.getAll() });
  readonly errorKey = computed(() => {
    const error = this.bots.error();

    return error ? extractErrorKey(error) : this.actionErrorKey();
  });
  readonly rows = computed(() =>
    this.bots.hasValue()
      ? this.bots.value().map((bot) => ({
          ...bot,
          lastUsed:
            bot.lastUsedAt &&
            formatDate(bot.lastUsedAt, this.locale(), {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
        }))
      : null,
  );

  toggleScope(scope: ApiScope): void {
    this.selectedScopes.update((scopes) =>
      scopes.includes(scope)
        ? scopes.filter((selected) => selected !== scope)
        : [...scopes, scope],
    );
  }

  create(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    this.run(
      this.botService
        .create({ name: input.value, scopes: [...this.selectedScopes()] })
        .pipe(
          tap(({ bot, apiKey }) => {
            input.value = '';
            this.newKey.set({ name: bot.name, apiKey });
          }),
        ),
    );
  }

  replaceKey({ id, name }: Bot): void {
    this.run(
      this.botService
        .replaceKey(id)
        .pipe(tap(({ apiKey }) => this.newKey.set({ name, apiKey }))),
    );
  }

  delete({ id }: Bot): void {
    this.run(this.botService.delete(id));
  }

  private run(request: Observable<unknown>): void {
    this.isPending.set(true);
    this.newKey.set(null);
    this.deletingId.set(null);
    this.actionErrorKey.set(null);

    request
      .pipe(
        tap(() => this.bots.reload()),
        catchError((error: unknown) => {
          this.actionErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
