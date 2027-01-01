import { lift, setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { MarkType, NodeType } from 'prosemirror-model';
import { liftListItem, wrapInList } from 'prosemirror-schema-list';
import { Command, EditorState } from 'prosemirror-state';

import { schema } from './schema';

export interface EditorTool {
  id: string;
  labelKey: string;
  icon: string;
  shortcut?: string;
  command: Command;
  isActive: (state: EditorState) => boolean;
}

const { nodes, marks } = schema;

function findDepth({ selection }: EditorState, types: NodeType[]): number {
  const { $from } = selection;
  let depth = $from.depth;

  while (depth > 0 && !types.includes($from.node(depth).type)) {
    depth--;
  }

  return depth;
}

function hasMark(type: MarkType) {
  return ({ selection, storedMarks, doc }: EditorState): boolean => {
    const { empty, from, to, $from } = selection;

    return empty
      ? !!type.isInSet(storedMarks ?? $from.marks())
      : doc.rangeHasMark(from, to, type);
  };
}

function toggleBlock(type: NodeType) {
  const isActive = (state: EditorState) => findDepth(state, [type]) > 0;
  const command: Command = (state, dispatch) =>
    setBlockType(isActive(state) ? nodes['paragraph'] : type)(state, dispatch);

  return { isActive, command };
}

function toggleQuote() {
  const type = nodes['blockquote'];
  const isActive = (state: EditorState) => findDepth(state, [type]) > 0;
  const command: Command = (state, dispatch) =>
    (isActive(state) ? lift : wrapIn(type))(state, dispatch);

  return { isActive, command };
}

function toggleList(type: NodeType) {
  const lists = [nodes['bullet_list'], nodes['ordered_list']];
  const isActive = (state: EditorState) => {
    const depth = findDepth(state, lists);

    return depth > 0 && state.selection.$from.node(depth).type === type;
  };
  const command: Command = (state, dispatch) => {
    const depth = findDepth(state, lists);

    if (!depth) {
      return wrapInList(type)(state, dispatch);
    }

    if (isActive(state)) {
      return liftListItem(nodes['list_item'])(state, dispatch);
    }

    dispatch?.(
      state.tr.setNodeMarkup(state.selection.$from.before(depth), type),
    );
    return true;
  };

  return { isActive, command };
}

const removeLink: Command = (state, dispatch) => {
  const { empty, from, to, $from } = state.selection;
  const start = $from.pos - $from.textOffset;
  const end = start + ($from.parent.maybeChild($from.index())?.nodeSize ?? 0);

  dispatch?.(
    empty
      ? state.tr.removeMark(start, end, marks['link'])
      : state.tr.removeMark(from, to, marks['link']),
  );
  return true;
};

export function addLink(href: string, text: string): Command {
  return (state, dispatch) => {
    const { empty, from, to } = state.selection;
    const link = marks['link'].create({ href });

    dispatch?.(
      empty
        ? state.tr.replaceSelectionWith(
            schema.text(text || href, [link]),
            false,
          )
        : state.tr.addMark(from, to, link),
    );
    return true;
  };
}

export const EDITOR_TOOLS: readonly EditorTool[] = [
  {
    id: 'bold',
    labelKey: 'ui.editor.bold',
    icon: 'bold',
    shortcut: 'Mod-b',
    command: toggleMark(marks['strong']),
    isActive: hasMark(marks['strong']),
  },
  {
    id: 'italic',
    labelKey: 'ui.editor.italic',
    icon: 'italic',
    shortcut: 'Mod-i',
    command: toggleMark(marks['em']),
    isActive: hasMark(marks['em']),
  },
  {
    id: 'strike',
    labelKey: 'ui.editor.strike',
    icon: 'strikethrough',
    shortcut: 'Mod-Shift-x',
    command: toggleMark(marks['strike']),
    isActive: hasMark(marks['strike']),
  },
  {
    id: 'link',
    labelKey: 'ui.editor.link',
    icon: 'link',
    command: removeLink,
    isActive: hasMark(marks['link']),
  },
  {
    id: 'heading',
    labelKey: 'ui.editor.heading',
    icon: 'heading',
    ...toggleBlock(nodes['heading']),
  },
  {
    id: 'quote',
    labelKey: 'ui.editor.quote',
    icon: 'quote',
    ...toggleQuote(),
  },
  {
    id: 'bullets',
    labelKey: 'ui.editor.bullets',
    icon: 'list',
    ...toggleList(nodes['bullet_list']),
  },
  {
    id: 'numbers',
    labelKey: 'ui.editor.numbers',
    icon: 'list-ordered',
    ...toggleList(nodes['ordered_list']),
  },
  {
    id: 'code',
    labelKey: 'ui.editor.code',
    icon: 'code',
    shortcut: 'Mod-e',
    command: toggleMark(marks['code']),
    isActive: hasMark(marks['code']),
  },
  {
    id: 'code_block',
    labelKey: 'ui.editor.code_block',
    icon: 'code-block',
    ...toggleBlock(nodes['code_block']),
  },
];
