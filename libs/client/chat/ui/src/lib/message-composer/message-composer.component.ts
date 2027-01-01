import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { MESSAGE_LIMITS } from '@chatjar/infra';

import { LayoutService, LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

import {
  EditorComponent,
  EditorToolbarComponent,
} from '@chatjar/client/editor/ui';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

const MARKDOWN_MODE = 'markdown';
const RICH_TEXT_MODE = 'rich-text';
const COUNTER_START = MESSAGE_LIMITS.TEXT_LENGTH * 0.9;

@Component({
  selector: 'cj-message-composer',
  imports: [
    EditorComponent,
    EditorToolbarComponent,
    NgTemplateOutlet,
    TranslatePipe,
  ],
  templateUrl: './message-composer.component.html',
  styleUrl: './message-composer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageComposerComponent {
  private readonly injector = inject(Injector);
  private readonly storage = inject(LocalStorageService);

  readonly isDisabled = input.required<boolean>();
  readonly text = model('');

  readonly send = output<string>();

  // ! Read by name, because using the class here would load the editor at once
  readonly editor = viewChild<EditorComponent>('editor');
  private readonly textarea =
    viewChild<ElementRef<HTMLTextAreaElement>>('textarea');

  readonly maxLength = MESSAGE_LIMITS.TEXT_LENGTH;
  readonly isMobileView = inject(LayoutService).isMobileView;
  // * Phones have no Shift + Enter, so there Enter starts a new line
  readonly sendsOnEnter = computed(() => !this.isMobileView());
  readonly isRichText = signal(
    this.storage.getItem(StorageKeys.EditorMode) !== MARKDOWN_MODE,
  );
  readonly hasSwitched = signal(false);
  readonly isToolsOpen = signal(false);
  readonly hasTools = computed(
    () => !this.isMobileView() || this.isToolsOpen(),
  );
  readonly hasCounter = computed(() => this.text().length > COUNTER_START);
  readonly isTooLong = computed(
    () => this.text().trim().length > this.maxLength,
  );
  readonly canSend = computed(
    () => !this.isDisabled() && !this.isTooLong() && !!this.text().trim(),
  );

  onEnter(event: Event): void {
    // * While composing, Enter picks a suggestion from the input method
    if (!this.sendsOnEnter() || (event as KeyboardEvent).isComposing) {
      return;
    }

    event.preventDefault();
    this.submit();
  }

  submit(): void {
    if (this.canSend()) {
      this.send.emit(this.text().trim());
      this.text.set('');
      this.focus();
    }
  }

  switchMode(): void {
    this.isRichText.update((isRichText) => !isRichText);
    this.hasSwitched.set(true);
    this.storage.setItem(
      StorageKeys.EditorMode,
      this.isRichText() ? RICH_TEXT_MODE : MARKDOWN_MODE,
    );
    afterNextRender(() => this.focus(), { injector: this.injector });
  }

  private focus(): void {
    this.editor()?.focus();
    this.textarea()?.nativeElement.focus();
  }
}
