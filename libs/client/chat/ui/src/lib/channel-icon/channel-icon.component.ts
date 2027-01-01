import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import { Channel } from '@chatjar/infra';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-channel-icon',
  imports: [TranslatePipe],
  templateUrl: './channel-icon.component.html',
  styleUrl: './channel-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelIconComponent {
  readonly channel = input.required<Channel>();

  readonly icon = computed(() => {
    const channel = this.channel();

    if (channel.type === 'dm') {
      return { name: 'user', labelKey: 'ui.dm.with' };
    }

    return channel.isRestricted
      ? { name: 'lock', labelKey: 'ui.channels.members_only' }
      : { name: 'hash', labelKey: null };
  });
}
