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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { filter, tap } from 'rxjs';

import { IMAGE_TYPES, MESSAGE_LIMITS } from '@chatjar/infra';

import { LayoutService, LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';
import { ImageComponent } from '@chatjar/client/infra/ui';

import { OutgoingImage } from '@chatjar/client/chat/data-access';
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
    ImageComponent,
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
  readonly isEditing = input(false);
  readonly canAttach = input(false);
  readonly image = input<OutgoingImage | null>(null);
  readonly text = model('');

  readonly send = output<string>();
  readonly cancelled = output<void>();
  readonly attached = output<File>();
  readonly detached = output<void>();

  // ! Read by name, because using the class here would load the editor at once
  readonly editor = viewChild<EditorComponent>('editor');
  private readonly textarea =
    viewChild<ElementRef<HTMLTextAreaElement>>('textarea');

  readonly imageTypes = IMAGE_TYPES.join();
  readonly maxLength = MESSAGE_LIMITS.TEXT_LENGTH;
  readonly isMobileView = inject(LayoutService).isMobileView;
  readonly sendsOnEnter = computed(() => !this.isMobileView());
  readonly isRichText = signal(this.prefersRichText());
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
    () =>
      !this.isDisabled() &&
      !this.isTooLong() &&
      (!!this.text().trim() || !!this.image()),
  );

  constructor() {
    this.storage.changes$
      .pipe(
        filter(({ key }) => key === StorageKeys.EditorMode),
        tap(() => {
          this.hasSwitched.set(false);
          this.isRichText.set(this.prefersRichText());
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  focus(): void {
    this.editor()?.focus();
    this.textarea()?.nativeElement.focus();
  }

  onPick(input: HTMLInputElement): void {
    this.attach(input.files);
    input.value = '';
  }

  onPaste({ clipboardData }: ClipboardEvent): void {
    // * Office apps add a picture of the text they copy
    if (!clipboardData?.getData('text/plain')) {
      this.attach(clipboardData?.files);
    }
  }

  attach(files: FileList | null | undefined): void {
    if (files?.length && this.canAttach() && !this.isDisabled()) {
      this.attached.emit(files[0]);
      this.focus();
    }
  }

  onEnter(event: Event): void {
    if (!this.sendsOnEnter() || (event as KeyboardEvent).isComposing) {
      return;
    }

    event.preventDefault();
    this.submit();
  }

  submit(): void {
    if (!this.canSend()) {
      return;
    }

    this.send.emit(this.text().trim());

    if (!this.isEditing()) {
      this.text.set('');
      this.focus();
    }
  }

  onEscape(event: Event): void {
    const isForSomethingElse =
      (event as KeyboardEvent).isComposing || this.editor()?.isAddingLink();

    if (this.isEditing() && !isForSomethingElse) {
      this.cancelled.emit();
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

  private prefersRichText(): boolean {
    return this.storage.getItem(StorageKeys.EditorMode) !== MARKDOWN_MODE;
  }
}
