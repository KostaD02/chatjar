import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';

import { ClipboardService } from '@chatjar/client/infra/core';

import { hasCodeBlock, renderMarkdown } from '@chatjar/client/markdown/core';
import { HighlightService } from '@chatjar/client/markdown/data-access';

import { CopyCodeComponent } from './copy-code/copy-code.component';

@Component({
  selector: 'cj-markdown',
  templateUrl: './markdown.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarkdownComponent {
  private readonly clipboard = inject(ClipboardService);
  private readonly highlightService = inject(HighlightService);

  readonly text = input.required<string>();

  private readonly content =
    viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly buttons = viewChild.required('buttons', {
    read: ViewContainerRef,
  });

  readonly hasCode = computed(() => hasCodeBlock(this.text()));
  readonly html = computed(() =>
    renderMarkdown(
      this.text(),
      this.hasCode() ? this.highlightService.highlighter() : null,
    ),
  );

  constructor() {
    effect(() => {
      if (this.hasCode()) {
        untracked(() => this.highlightService.load());
      }
    });

    afterRenderEffect(() => {
      this.html();
      untracked(() => this.addCopyButtons());
    });
  }

  private addCopyButtons(): void {
    this.buttons().clear();

    if (!this.hasCode() || !this.clipboard.isAvailable) {
      return;
    }

    this.content()
      .nativeElement.querySelectorAll('pre')
      .forEach((block) => {
        const code = block.textContent;
        const button = this.buttons().createComponent(CopyCodeComponent);

        button.setInput('code', code);
        block.classList.add('kd-code-copy');
        block.append(button.location.nativeElement);
      });
  }
}
