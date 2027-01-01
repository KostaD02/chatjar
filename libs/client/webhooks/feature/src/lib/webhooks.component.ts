import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { catchError, delay, EMPTY, finalize, Observable, tap } from 'rxjs';

import {
  Webhook,
  WEBHOOK_EVENT_TYPES,
  WEBHOOK_LIMITS,
  WebhookEventType,
} from '@chatjar/infra';

import { CopyTextComponent } from '@chatjar/client/infra/ui';
import { extractErrorKey } from '@chatjar/client/infra/util';

import { ACCOUNT_NAVIGATION } from '@chatjar/client/header/core';
import { SectionComponent } from '@chatjar/client/header/ui';
import { formatDate } from '@chatjar/client/i18n/core';
import { I18nService } from '@chatjar/client/i18n/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { IdentityService } from '@chatjar/client/identity/data-access';
import { WebhookService } from '@chatjar/client/webhooks/data-access';

const TEST_RESULT_DELAY_MS = 1500;

interface WebhookStatus {
  isFailing: boolean;
  label: string;
  reason: string | null;
  params: Record<string, string | number>;
}

function toggle<T>(items: readonly T[], item: T): T[] {
  return items.includes(item)
    ? items.filter((other) => other !== item)
    : [...items, item];
}

@Component({
  selector: 'cj-webhooks',
  imports: [CopyTextComponent, SectionComponent, TranslatePipe],
  templateUrl: './webhooks.component.html',
  styleUrl: './webhooks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WebhooksComponent {
  private readonly webhookService = inject(WebhookService);
  private readonly identityService = inject(IdentityService);
  private readonly locale = inject(I18nService).locale;

  readonly navigation = ACCOUNT_NAVIGATION;
  readonly limits = WEBHOOK_LIMITS;

  readonly selectedEvents = signal<readonly WebhookEventType[]>([
    'message.created',
  ]);
  readonly selectedChannelIds = signal<readonly string[]>([]);
  readonly selectedBotId = signal<string | null>(null);
  readonly secret = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly isPending = signal(false);
  readonly actionErrorKey = signal<string | null>(null);

  readonly webhooks = rxResource({
    stream: () => this.webhookService.getAll(),
  });
  readonly bots = rxResource({
    stream: () => this.webhookService.getBots(),
    defaultValue: [],
  });
  private readonly channels = rxResource({
    stream: () => this.webhookService.getChannels(),
    defaultValue: [],
  });

  readonly eventOptions = computed(() =>
    WEBHOOK_EVENT_TYPES.filter(
      (type) => type !== 'user.joined' || this.identityService.isAdmin(),
    ).map((type) => ({
      type,
      label: `ui.webhooks.events.${type.replace('.', '_')}`,
    })),
  );
  readonly rooms = computed(() =>
    this.channels.hasValue()
      ? this.channels.value().filter((channel) => channel.type === 'room')
      : [],
  );
  readonly errorKey = computed(() => {
    const error = this.webhooks.error();

    return error ? extractErrorKey(error) : this.actionErrorKey();
  });
  readonly rows = computed(() =>
    this.webhooks.hasValue()
      ? this.webhooks.value().map((webhook) => ({
          ...webhook,
          status: this.describe(webhook),
        }))
      : null,
  );

  toggleEvent(type: WebhookEventType): void {
    this.selectedEvents.update((types) => toggle(types, type));
  }

  toggleChannel(id: string): void {
    this.selectedChannelIds.update((ids) => toggle(ids, id));
  }

  create(event: Event, url: HTMLInputElement): void {
    event.preventDefault();
    this.run(
      this.webhookService
        .create({
          url: url.value,
          events: [...this.selectedEvents()],
          channelIds: [...this.selectedChannelIds()],
          botId: this.selectedBotId(),
        })
        .pipe(
          tap(({ secret }) => {
            url.value = '';
            this.selectedChannelIds.set([]);
            this.secret.set(secret);
          }),
        ),
    );
  }

  // * The list is loaded again once the result should be known
  test({ id }: Webhook): void {
    this.run(this.webhookService.test(id).pipe(delay(TEST_RESULT_DELAY_MS)));
  }

  enable({ id }: Webhook): void {
    this.run(this.webhookService.enable(id));
  }

  delete({ id }: Webhook): void {
    this.run(this.webhookService.delete(id));
  }

  private describe({
    isActive,
    lastFailure,
    lastDeliveredAt,
  }: Webhook): WebhookStatus {
    if (lastFailure || !isActive) {
      return {
        isFailing: true,
        label: isActive ? 'ui.webhooks.failing' : 'ui.webhooks.off',
        reason: lastFailure && `ui.webhooks.reasons.${lastFailure.reason}`,
        params: { code: lastFailure?.statusCode ?? '' },
      };
    }

    return {
      isFailing: false,
      label: lastDeliveredAt ? 'ui.webhooks.delivered' : 'ui.webhooks.unused',
      reason: null,
      params: {
        date: lastDeliveredAt
          ? formatDate(lastDeliveredAt, this.locale(), {
              dateStyle: 'medium',
              timeStyle: 'short',
            })
          : '',
      },
    };
  }

  private run(request: Observable<unknown>): void {
    this.isPending.set(true);
    this.secret.set(null);
    this.deletingId.set(null);
    this.actionErrorKey.set(null);

    request
      .pipe(
        tap(() => this.webhooks.reload()),
        catchError((error: unknown) => {
          this.actionErrorKey.set(extractErrorKey(error));
          return EMPTY;
        }),
        finalize(() => this.isPending.set(false)),
      )
      .subscribe();
  }
}
