import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
} from '@angular/core';

import { MESSAGE_LIMITS } from '@chatjar/infra';

import { TranslatePipe } from '@chatjar/client/i18n/ui';

@Component({
  selector: 'cj-message-composer',
  imports: [TranslatePipe],
  templateUrl: './message-composer.component.html',
  styleUrl: './message-composer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageComposerComponent {
  readonly isDisabled = input.required<boolean>();
  readonly text = model('');

  readonly send = output<string>();

  readonly canSend = computed(() => !this.isDisabled() && !!this.text().trim());
  readonly maxLength = MESSAGE_LIMITS.TEXT_LENGTH;

  onEnter(event: Event): void {
    const { shiftKey, isComposing } = event as KeyboardEvent;

    // * While composing, Enter picks a suggestion from the input method
    if (shiftKey || isComposing) {
      return;
    }

    event.preventDefault();
    this.submit();
  }

  submit(): void {
    if (this.canSend()) {
      this.send.emit(this.text().trim());
      this.text.set('');
    }
  }
}
