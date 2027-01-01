import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import { ActorKind } from '@chatjar/infra';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

const LABEL_KEYS: Partial<Record<ActorKind, string>> = {
  bot: 'ui.bots.bot',
  guest: 'ui.chat.anonymous',
};

@Component({
  selector: 'cj-actor-chip',
  imports: [TranslatePipe],
  templateUrl: './actor-chip.component.html',
  styleUrl: './actor-chip.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActorChipComponent {
  readonly kind = input.required<ActorKind>();

  readonly labelKey = computed(() => LABEL_KEYS[this.kind()]);
}
