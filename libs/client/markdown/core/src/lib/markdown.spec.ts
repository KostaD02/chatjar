import { hasCodeBlock, renderMarkdown } from './markdown';

const render = (text: string) => renderMarkdown(text).trim();

describe('renderMarkdown', () => {
  it.each([
    [
      '**bold** _italic_ ~~gone~~',
      '<p><strong>bold</strong> <em>italic</em> <s>gone</s></p>',
    ],
    ['one\ntwo', '<p>one<br>\ntwo</p>'],
    ['# title', '<h3>title</h3>'],
    ['###### small title', '<h6>small title</h6>'],
    ['> quote', '<blockquote>\n<p>quote</p>\n</blockquote>'],
    ['- one\n- two', '<ul>\n<li>one</li>\n<li>two</li>\n</ul>'],
    ['3. three', '<ol start="3">\n<li>three</li>\n</ol>'],
    ['`a < b`', '<p><code>a &lt; b</code></p>'],
    ['```\na < b\n```', '<pre><code>a &lt; b\n</code></pre>'],
  ])('formats %j', (text, html) => {
    expect(render(text)).toBe(html);
  });

  it('colours code blocks in their language', () => {
    const highlight = vi.fn((code: string) => `<i>${code.trim()}</i>`);
    const text = '```ts title\n1\n```\n\n`2`\n\n- ```\n  3\n  ```';

    expect(renderMarkdown(text, highlight)).toContain(
      '<pre><code class="hljs"><i>1</i></code></pre>\n<p><code>2</code></p>',
    );
    expect(highlight.mock.calls).toEqual([
      ['1\n', 'ts'],
      ['3\n', ''],
    ]);
  });

  it.each([
    ['```\n1\n```', true],
    ['- ~~~\n  1\n  ~~~', true],
    ['`1`', false],
  ])('knows if %j has a code block', (text, expected) => {
    expect(hasCodeBlock(text)).toBe(expected);
  });

  it.each([
    ['[docs](https://example.com)', 'https://example.com', 'docs'],
    ['[bank](https://example.com "Your bank")', 'https://example.com', 'bank'],
    ['https://example.com', 'https://example.com', 'https://example.com'],
    ['[mail](mailto:me@example.com)', 'mailto:me@example.com', 'mail'],
  ])('opens %s in a new tab and shows where it goes', (text, url, label) => {
    expect(render(text)).toBe(
      `<p><a href="${url}" title="${url}" target="_blank" rel="noopener noreferrer nofollow">${label}</a></p>`,
    );
  });

  it.each([
    '[x](javascript:alert(1))',
    '[x](JAVASCRIPT:alert(1))',
    '[x](data:text/html,hi)',
    '[x](vbscript:x)',
    '[x](file:///etc/passwd)',
    '[x](//example.com)',
    '[x](/api/identity)',
    'readme.md',
  ])('makes no link out of %s', (text) => {
    expect(render(text)).toBe(`<p>${text}</p>`);
  });

  it.each([
    ['<script>alert(1)</script>'],
    ['<img src=x onerror=alert(1)>'],
    ['<iframe src=x></iframe>'],
    ['<b>bold</b>'],
  ])('shows %s as text', (text) => {
    const html = render(text);

    expect(html).toMatch(/^<p>&lt;.*&gt;<\/p>$/);
    expect(html.match(/<[^>]+>/g)).toEqual(['<p>', '</p>']);
  });

  it('never loads images', () => {
    const html = render('![cat](https://example.com/cat.png)');

    expect(html).not.toContain('<img');
    expect(html).toContain('href="https://example.com/cat.png"');
  });

  it('keeps what other Markdown would hide or change', () => {
    expect(render('[a]: https://example.com')).toContain('[a]:');
    expect(render('&lt; &copy;')).toBe('<p>&amp;lt; &amp;copy;</p>');
    expect(render('title\n---')).toBe('<p>title<br>\n---</p>');
  });

  it.each(['#', '-', '>', '[](https://example.com)'])(
    'shows %s as it was typed, because nothing else would be left',
    (text) => {
      expect(render(text)).toBe(`<p>${text.replace('>', '&gt;')}</p>`);
    },
  );
});
