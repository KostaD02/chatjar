import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { PagedList } from './paged-list';

@Component({
  selector: 'cj-load-more',
  imports: [TranslatePipe],
  templateUrl: './load-more.component.html',
  styleUrl: './load-more.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadMoreComponent {
  readonly list =
    input.required<
      Pick<PagedList<{ id: string }>, 'isLoading' | 'errorKey' | 'loadMore'>
    >();
  readonly hasMore = input.required<boolean>();
}
