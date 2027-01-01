import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EDITOR_TOOLS } from '@chatjar/client/editor/core';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { EditorComponent } from '../editor/editor.component';

@Component({
  selector: 'cj-editor-toolbar',
  imports: [TranslatePipe],
  templateUrl: './editor-toolbar.component.html',
  styleUrl: './editor-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditorToolbarComponent {
  readonly editor = input.required<EditorComponent>();

  readonly tools = EDITOR_TOOLS;
}
