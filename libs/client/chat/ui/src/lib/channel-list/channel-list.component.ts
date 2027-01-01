import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ListedChannel } from '@chatjar/client/chat/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { ChannelIconComponent } from '../channel-icon/channel-icon.component';

@Component({
  selector: 'cj-channel-list',
  imports: [ChannelIconComponent, RouterLink, TranslatePipe],
  templateUrl: './channel-list.component.html',
  styleUrl: './channel-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelListComponent {
  readonly channels = input.required<readonly ListedChannel[]>();
  readonly currentId = input.required<string | undefined>();
  readonly canMessage = input(false);

  readonly newDm = output<void>();

  readonly groups = computed(() => [
    {
      labelKey: 'ui.chat.channels',
      canAdd: false,
      channels: this.channels().filter(({ type }) => type === 'room'),
    },
    ...(this.canMessage()
      ? [
          {
            labelKey: 'ui.dm.title',
            canAdd: true,
            channels: this.channels().filter(({ type }) => type === 'dm'),
          },
        ]
      : []),
  ]);
}
