import { schema as basicSchema } from 'prosemirror-markdown';
import { NodeSpec, Schema } from 'prosemirror-model';

import { HEADING_SHIFT, markdown } from '@chatjar/client/markdown/core';

const { nodes, marks } = basicSchema.spec;
const LEVELS = [1, 2, 3, 4, 5, 6];

const extend = (name: string, changes: NodeSpec): NodeSpec => ({
  ...nodes.get(name),
  ...changes,
});

// * Only what messages can show, so nothing gets lost between the two modes
export const schema = new Schema({
  nodes: nodes
    .remove('horizontal_rule')
    .remove('image')
    .update(
      'heading',
      extend('heading', {
        content: 'text*',
        parseDOM: LEVELS.map((level) => ({
          tag: `h${level}`,
          attrs: { level: Math.max(level - HEADING_SHIFT, 1) },
        })),
        toDOM: ({ attrs }) => [
          `h${Math.min(attrs['level'] + HEADING_SHIFT, 6)}`,
          0,
        ],
      }),
    )
    .update(
      'bullet_list',
      extend('bullet_list', {
        attrs: { tight: { default: true } },
        parseDOM: [{ tag: 'ul' }],
      }),
    )
    .update(
      'ordered_list',
      extend('ordered_list', {
        attrs: { order: { default: 1 }, tight: { default: true } },
        parseDOM: [
          {
            tag: 'ol',
            getAttrs: (list) => ({ order: (list as HTMLOListElement).start }),
          },
        ],
      }),
    )
    .update('hard_break', extend('hard_break', { linebreakReplacement: true })),
  marks: marks
    .update('link', {
      attrs: { href: {} },
      inclusive: false,
      parseDOM: [
        {
          tag: 'a[href]',
          getAttrs: (link) => {
            const href = link.getAttribute('href') ?? '';

            return markdown.validateLink(href) && { href };
          },
        },
      ],
      toDOM: ({ attrs }) => [
        'a',
        { href: attrs['href'], title: attrs['href'] },
      ],
    })
    .addToEnd('strike', {
      parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }],
      toDOM: () => ['s'],
    }),
});
