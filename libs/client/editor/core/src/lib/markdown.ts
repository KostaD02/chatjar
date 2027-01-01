import {
  defaultMarkdownParser,
  defaultMarkdownSerializer,
  MarkdownParser,
  MarkdownSerializer,
} from 'prosemirror-markdown';
import { Fragment, Node } from 'prosemirror-model';

import { markdown } from '@chatjar/client/markdown/core';

import { schema } from './schema';

const { blockquote, paragraph, list_item, bullet_list, ordered_list } =
  defaultMarkdownParser.tokens;
const { heading, fence, em, strong, code_inline } =
  defaultMarkdownParser.tokens;

const parser = new MarkdownParser(schema, markdown, {
  blockquote,
  paragraph,
  list_item,
  bullet_list,
  ordered_list,
  heading,
  fence,
  em,
  strong,
  code_inline,
  s: { mark: 'strike' },
  link: {
    mark: 'link',
    getAttrs: (token) => ({ href: token.attrGet('href') }),
  },
  hardbreak: { node: 'hard_break' },
  softbreak: { node: 'hard_break' },
});

const serializer = new MarkdownSerializer(
  {
    ...defaultMarkdownSerializer.nodes,
    bullet_list: (state, node) => state.renderList(node, '  ', () => '- '),
    // * Neighbours are lines of one text, and an empty one is a blank line
    paragraph: (state, node, parent, index) => {
      const isLast = parent.maybeChild(index + 1)?.type !== node.type;

      state.renderInline(node);

      if (isLast) {
        state.closeBlock(node);
      } else if (node.childCount) {
        state.ensureNewLine();
      } else {
        state.write('\n');
      }
    },
    hard_break: (state, _node, parent) =>
      state.write(parent.type.name === 'heading' ? ' ' : '\n'),
    // * Backslashes would break an address
    text: (state, { text = '' }) => {
      let end = 0;

      markdown.linkify.match(text)?.forEach(({ index, lastIndex }) => {
        state.text(text.slice(end, index));
        state.text(text.slice(index, lastIndex), false);
        end = lastIndex;
      });
      state.text(text.slice(end));
    },
  },
  {
    ...defaultMarkdownSerializer.marks,
    strike: {
      open: '~~',
      close: '~~',
      mixable: true,
      expelEnclosingWhitespace: true,
    },
  },
);

function splitLines(node: Node): Node {
  const children: Node[] = [];

  node.forEach((child) => {
    if (child.type !== schema.nodes['paragraph']) {
      children.push(child.isTextblock ? child : splitLines(child));
      return;
    }

    if (children[children.length - 1]?.type === child.type) {
      children.push(child.type.create());
    }

    let line: Node[] = [];

    child.forEach((part) => {
      if (part.type === schema.nodes['hard_break']) {
        children.push(child.copy(Fragment.from(line)));
        line = [];
      } else {
        line.push(part);
      }
    });
    children.push(child.copy(Fragment.from(line)));
  });

  return node.copy(Fragment.from(children));
}

// * Every line gets its own paragraph, so a heading or a quote changes one line
export function parseMarkdown(text: string): Node {
  return splitLines(parser.parse(text));
}

export function serializeMarkdown(doc: Node): string {
  if (!doc.textContent.trim()) {
    return '';
  }

  const text = serializer.serialize(doc);
  const plain = text.replace(/\\([^\w\s])|<(https?:[^\s<>]+)>/g, '$1$2');

  // * Bots read the same text, so leave out what changes nothing
  return markdown.render(plain) === markdown.render(text) ? plain : text;
}
