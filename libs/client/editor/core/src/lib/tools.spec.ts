import { EditorState, TextSelection } from 'prosemirror-state';

import { parseMarkdown, serializeMarkdown } from './markdown';
import { addLink, EDITOR_TOOLS } from './tools';

const setup = (text: string, from = 1, to = from) => {
  const doc = parseMarkdown(text);
  let state = EditorState.create({
    doc,
    selection: TextSelection.create(doc, from, to),
  });
  const find = (id: string) => {
    const tool = EDITOR_TOOLS.find((tool) => tool.id === id);

    if (!tool) {
      throw new Error(id);
    }

    return tool;
  };
  const run = (command: ReturnType<typeof find>['command']) => {
    command(state, (tr) => (state = state.apply(tr)));
    return serializeMarkdown(state.doc);
  };

  return {
    use: (id: string) => run(find(id).command),
    isActive: (id: string) => find(id).isActive(state),
    link: (href: string, text = '') => run(addLink(href, text)),
  };
};

describe('EDITOR_TOOLS', () => {
  it.each([
    ['bold', '**one** two'],
    ['italic', '*one* two'],
    ['strike', '~~one~~ two'],
    ['code', '`one` two'],
    ['heading', '# one two'],
    ['quote', '> one two'],
    ['bullets', '- one two'],
    ['numbers', '1. one two'],
    ['code_block', '```\none two\n```'],
  ])('turns %s on and off', (id, text) => {
    const { use, isActive } = setup('one two', 1, 4);

    expect(isActive(id)).toBe(false);
    expect(use(id)).toBe(text);
    expect(isActive(id)).toBe(true);
    expect(use(id)).toBe('one two');
  });

  it('changes only the current line', () => {
    expect(setup('one\ntwo').use('heading')).toBe('# one\n\ntwo');
  });

  it('turns one kind of list into the other', () => {
    const { use, isActive } = setup('- one\n- two', 3);

    expect(use('numbers')).toBe('1. one\n2. two');
    expect(isActive('bullets')).toBe(false);
  });

  it('adds a link to the selection, or with its own text', () => {
    const href = 'https://example.com';

    expect(setup('one two', 1, 4).link(href)).toBe(`[one](${href}) two`);
    expect(setup('').link(href, 'docs')).toBe(`[docs](${href})`);
    expect(setup('').link(href)).toBe(href);
  });

  it('removes the link around the cursor', () => {
    const { use, isActive } = setup('a [link](https://example.com) b', 5);

    expect(isActive('link')).toBe(true);
    expect(use('link')).toBe('a link b');
  });
});
