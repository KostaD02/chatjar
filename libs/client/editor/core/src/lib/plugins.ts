import {
  baseKeymap,
  chainCommands,
  createParagraphNear,
  exitCode,
  liftEmptyBlock,
  newlineInCode,
  splitBlock,
} from 'prosemirror-commands';
import { history, redo, undo } from 'prosemirror-history';
import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  undoInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { MarkType } from 'prosemirror-model';
import {
  liftListItem,
  sinkListItem,
  splitListItem,
} from 'prosemirror-schema-list';
import { Command, Plugin } from 'prosemirror-state';

import { schema } from './schema';
import { EDITOR_TOOLS } from './tools';

export interface EditorActions {
  sendsOnEnter: () => boolean;
  submit: () => void;
  openLink: () => void;
}

const { nodes, marks } = schema;

// * A second Enter at the end of the code leaves it
const leaveCode: Command = (state, dispatch) => {
  const { empty, $from } = state.selection;
  const { type, textContent } = $from.parent;
  const isAtEnd = $from.parentOffset === $from.parent.content.size;

  if (!empty || !isAtEnd || !type.spec.code || !textContent.endsWith('\n')) {
    return false;
  }

  return exitCode(
    state,
    dispatch && ((tr) => dispatch(tr.delete($from.pos - 1, $from.pos))),
  );
};

const addLine = chainCommands(
  leaveCode,
  newlineInCode,
  splitListItem(nodes['list_item']),
  createParagraphNear,
  liftEmptyBlock,
  splitBlock,
);

// * Turns typed **bold** into bold text, for people who know Markdown
function markInputRule(pattern: RegExp, mark: MarkType): InputRule {
  return new InputRule(pattern, ({ tr }, [, delimiter], start, end) => {
    const textEnd = end - delimiter.length + 1;

    return tr
      .delete(textEnd, end)
      .addMark(start + delimiter.length, textEnd, mark.create())
      .delete(start, start + delimiter.length)
      .removeStoredMark(mark);
  });
}

const rules = inputRules({
  rules: [
    wrappingInputRule(/^>\s$/, nodes['blockquote']),
    wrappingInputRule(/^[-+*]\s$/, nodes['bullet_list']),
    wrappingInputRule(
      /^(\d{1,9})\.\s$/,
      nodes['ordered_list'],
      ([, order]) => ({ order: Number(order) }),
      ([, order], { childCount, attrs }) =>
        childCount + attrs['order'] === Number(order),
    ),
    textblockTypeInputRule(/^(#{1,6})\s$/, nodes['heading'], ([, level]) => ({
      level: level.length,
    })),
    textblockTypeInputRule(/^```$/, nodes['code_block']),
    markInputRule(/(\*\*|__)(?=\S)[^*_]*[^*_\s]\1$/, marks['strong']),
    markInputRule(/(?<![\w*_])([*_])(?=[^\s*_])[^*_]*[^*_\s]\1$/, marks['em']),
    markInputRule(/(~~)(?=\S)[^~]*[^~\s]\1$/, marks['strike']),
    markInputRule(/(`)[^`]+\1$/, marks['code']),
  ],
});

export function createPlugins({
  sendsOnEnter,
  submit,
  openLink,
}: EditorActions): Plugin[] {
  const run =
    (action: () => void): Command =>
    () => {
      action();
      return true;
    };
  const shortcuts = EDITOR_TOOLS.flatMap(({ shortcut, command }) =>
    shortcut ? [[shortcut, command] as const] : [],
  );

  return [
    history(),
    rules,
    keymap({
      ...Object.fromEntries(shortcuts),
      'Mod-k': run(openLink),
      'Mod-z': undo,
      'Mod-y': redo,
      'Mod-Shift-z': redo,
      Backspace: undoInputRule,
      Enter: (state, dispatch) =>
        sendsOnEnter() ? run(submit)(state) : addLine(state, dispatch),
      'Shift-Enter': addLine,
      'Mod-Enter': run(submit),
      // * Tab moves the focus outside of lists, as everywhere else
      Tab: sinkListItem(nodes['list_item']),
      'Shift-Tab': liftListItem(nodes['list_item']),
    }),
    keymap(baseKeymap),
  ];
}
