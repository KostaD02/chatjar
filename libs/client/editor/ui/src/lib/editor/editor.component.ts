import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { Slice } from 'prosemirror-model';
import {
  Command,
  EditorState,
  Selection,
  Transaction,
} from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';

import {
  addLink,
  createPlugins,
  EDITOR_TOOLS,
  EditorTool,
  parseMarkdown,
  serializeMarkdown,
} from '@chatjar/client/editor/core';

import {
  LinkDialogComponent,
  NewLink,
} from '../link-dialog/link-dialog.component';

@Component({
  selector: 'cj-editor',
  imports: [LinkDialogComponent],
  templateUrl: './editor.component.html',
  styleUrl: './editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditorComponent {
  private readonly field = viewChild.required<ElementRef<HTMLElement>>('field');

  readonly label = input.required<string>();
  readonly isDisabled = input(false);
  readonly sendsOnEnter = input(true);
  readonly autoFocus = input(false);
  readonly text = model('');

  readonly submitted = output<void>();

  readonly activeTools = signal<readonly string[]>([]);
  readonly isAddingLink = signal(false);
  readonly hasSelection = signal(false);

  private readonly plugins = createPlugins({
    sendsOnEnter: () => this.sendsOnEnter(),
    submit: () => this.submitted.emit(),
    openLink: () => this.isAddingLink.set(true),
  });
  private view: EditorView | null = null;
  private written = '';

  constructor() {
    afterNextRender(() => {
      this.view = this.createView();
      this.update(this.view.state);

      if (this.autoFocus()) {
        this.focus();
      }
    });

    effect(() => {
      const text = this.text();

      untracked(() => {
        if (this.view && text !== this.written) {
          this.update(this.createState());
        }
      });
    });

    effect(() => {
      this.isDisabled();
      this.view?.setProps({});
    });

    inject(DestroyRef).onDestroy(() => this.view?.destroy());
  }

  focus(): void {
    this.view?.focus();
  }

  use({ id, command, isActive }: EditorTool): void {
    if (this.view && id === 'link' && !isActive(this.view.state)) {
      this.isAddingLink.set(true);
    } else {
      this.run(command);
    }
  }

  addLink({ href, text }: NewLink): void {
    this.isAddingLink.set(false);
    this.run(addLink(href, text));
  }

  private run(command: Command): void {
    if (this.view) {
      command(this.view.state, this.view.dispatch);
      this.view.focus();
    }
  }

  private createState(): EditorState {
    this.written = this.text();
    const doc = parseMarkdown(this.written);

    return EditorState.create({
      doc,
      selection: Selection.atEnd(doc),
      plugins: this.plugins,
    });
  }

  private createView(): EditorView {
    return new EditorView(
      { mount: this.field().nativeElement },
      {
        state: this.createState(),
        editable: () => !this.isDisabled(),
        // * Pasted files are for the composer, the editor would lose the focus
        handlePaste: (_, { clipboardData }) =>
          !!clipboardData?.files.length && !clipboardData.getData('text/plain'),
        clipboardTextParser: (text) =>
          Slice.maxOpen(parseMarkdown(text).content),
        dispatchTransaction: (transaction) => this.apply(transaction),
      },
    );
  }

  private apply(transaction: Transaction): void {
    if (!this.view) {
      return;
    }

    const state = this.view.state.apply(transaction);
    this.update(state);

    if (transaction.docChanged) {
      this.written = serializeMarkdown(state.doc);
      this.text.set(this.written);
    }
  }

  private update(state: EditorState): void {
    this.view?.updateState(state);
    this.hasSelection.set(!state.selection.empty);
    this.activeTools.set(
      EDITOR_TOOLS.filter(({ isActive }) => isActive(state)).map(
        ({ id }) => id,
      ),
    );
  }
}
