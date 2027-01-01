import { EditorState, Selection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';

import { parseMarkdown, serializeMarkdown } from './markdown';
import { createPlugins } from './plugins';

const setup = (text = '', isSendingOnEnter = true) => {
  const actions = {
    sendsOnEnter: () => isSendingOnEnter,
    submit: vi.fn(),
    openLink: vi.fn(),
  };
  const doc = parseMarkdown(text);
  const view = new EditorView(document.createElement('div'), {
    state: EditorState.create({
      doc,
      plugins: createPlugins(actions),
      selection: Selection.atEnd(doc),
    }),
  });
  const type = (typed: string) =>
    [...typed].forEach((letter) => {
      const { from, to } = view.state.selection;
      const insert = () => view.state.tr.insertText(letter, from, to);

      if (
        !view.someProp('handleTextInput', (handle) =>
          handle(view, from, to, letter, insert),
        )
      ) {
        view.dispatch(insert());
      }
    });
  const press = (key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, ...init });

    return !!view.someProp('handleKeyDown', (handle) => handle(view, event));
  };

  return {
    actions,
    type,
    press,
    getText: () => serializeMarkdown(view.state.doc),
  };
};

describe('createPlugins', () => {
  it.each([
    ['**bold** x', '**bold** x'],
    ['a _b c_ d', 'a *b c* d'],
    ['~~gone~~', '~~gone~~'],
    ['`code`', '`code`'],
    ['## title', '## title'],
    ['> quote', '> quote'],
    ['* item', '- item'],
    ['3. item', '3. item'],
  ])('formats %j while it is being typed', (typed, text) => {
    const { type, getText } = setup();

    type(typed);

    expect(getText()).toBe(text);
  });

  it.each(['snake_case_name', '2 * 3 * 4', '5 > 4', 'a**b'])(
    'leaves %j alone',
    (typed) => {
      const { type, getText } = setup();

      type(typed);

      expect(getText()).toBe(typed);
    },
  );

  it('sends on Enter and adds a line with Shift', () => {
    const { actions, press, type, getText } = setup('one');

    press('Enter', { shiftKey: true });
    type('two');

    expect(actions.submit).not.toHaveBeenCalled();
    expect(getText()).toBe('one\ntwo');

    press('Enter');

    expect(actions.submit).toHaveBeenCalledOnce();
    expect(getText()).toBe('one\ntwo');
  });

  it('adds a line on Enter when there is no Shift', () => {
    const { actions, press, type, getText } = setup('- one', false);

    press('Enter');
    type('two');

    expect(actions.submit).not.toHaveBeenCalled();
    expect(getText()).toBe('- one\n- two');

    press('Enter');
    press('Enter');
    type('after');

    expect(getText()).toBe('- one\n- two\n\nafter');
  });

  it('leaves a code block after an empty line', () => {
    const { press, type, getText } = setup('```\none\n```', false);

    press('Enter');
    press('Enter');
    type('after');

    expect(getText()).toBe('```\none\n```\n\nafter');
  });

  it('uses Tab in lists only', () => {
    const { press, getText } = setup('- one\n- two');

    expect(press('Tab')).toBe(true);
    expect(getText()).toBe('- one\n  - two');
    expect(press('Tab', { shiftKey: true })).toBe(true);
    expect(getText()).toBe('- one\n- two');
    expect(setup('text').press('Tab')).toBe(false);
  });

  it('knows the usual shortcuts', () => {
    const { actions, press, type, getText } = setup();

    press('b', { ctrlKey: true });
    type('x');

    expect(getText()).toBe('**x**');

    press('z', { ctrlKey: true });

    expect(getText()).toBe('');

    press('k', { ctrlKey: true });

    expect(actions.openLink).toHaveBeenCalledOnce();
  });
});
