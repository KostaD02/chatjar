import { renderMarkdown } from '@chatjar/client/markdown/core';

import { parseMarkdown, serializeMarkdown } from './markdown';
import { schema } from './schema';

const { doc, paragraph } = schema.nodes;
const lines = (...texts: string[]) =>
  doc.create(
    null,
    texts.map((text) => paragraph.create(null, text ? schema.text(text) : [])),
  );

describe('editor Markdown', () => {
  it.each([
    'hello',
    'one\ntwo',
    'one\n\ntwo',
    '**bold** *italic* ~~gone~~ `code`',
    '# title\n\ntext',
    '> one\n> two\n\nafter',
    '- one\n- two\n  - nested\n\nafter',
    '1. one\n2. two',
    '- one\n  more',
    '```js\na\n\nb\n```',
    '[docs](https://example.com)',
    'see https://example.com/a_b for more',
  ])('keeps %j as it is between the two modes', (text) => {
    expect(serializeMarkdown(parseMarkdown(text))).toBe(text);
  });

  it('gives every line its own paragraph', () => {
    const names: string[] = [];
    parseMarkdown('one\n**two\nthree**\n\nfour').forEach(({ textContent }) =>
      names.push(textContent),
    );

    expect(names).toEqual(['one', 'two', 'three', '', 'four']);
  });

  it.each([
    ['snake_case and 2 * 3', 'snake_case and 2 * 3'],
    ['/deploy [prod]', '/deploy [prod]'],
    ['https://example.com/~nino/*', 'https://example.com/~nino/*'],
    ['*not italic*', '\\*not italic\\*'],
    ['# not a title', '\\# not a title'],
    ['1. not a list', '1\\. not a list'],
    ['<b>', '<b>'],
  ])('escapes %j only when it has to', (typed, text) => {
    expect(serializeMarkdown(lines(typed))).toBe(text);
  });

  it.each([
    '*not italic*',
    '# not a title',
    '> not a quote',
    '- not a list',
    '`not code`',
    '[x](https://example.com)',
    'C:\\temp\\*',
  ])('shows %j to others exactly as it was typed', (typed) => {
    const element = document.createElement('div');
    element.innerHTML = renderMarkdown(serializeMarkdown(lines(typed)));

    expect(element.children).toHaveLength(1);
    expect(element.textContent?.trim()).toBe(typed);
  });

  it('is empty when there is nothing to read', () => {
    expect(serializeMarkdown(parseMarkdown('- '))).toBe('');
    expect(serializeMarkdown(lines('', ' '))).toBe('');
  });
});
