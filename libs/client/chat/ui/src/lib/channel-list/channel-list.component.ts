import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { ListedChannel } from '@chatjar/client/chat/data-access';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-channel-list',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './channel-list.component.html',
  styleUrl: './channel-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChannelListComponent {
  readonly channels = input.required<readonly ListedChannel[]>();
  readonly currentId = input.required<string | undefined>();
  readonly canMessage = input(false);

  readonly newDm = output<void>();
}
