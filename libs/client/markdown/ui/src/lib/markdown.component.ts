import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import { renderMarkdown } from '@chatjar/client/markdown/core';

@Component({
  selector: 'cj-markdown',
  templateUrl: './markdown.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownComponent {
  readonly text = input.required<string>();

  readonly html = computed(() => renderMarkdown(this.text()));
}
