import createParser, { type MarkdownIt } from 'markdown-it';

export type Highlighter = (code: string, language: string) => string;

const ALLOWED_LINK = /^(https?:\/\/|mailto:)/i;
export const HEADING_SHIFT = 2;

function createMarkdown(): MarkdownIt {
  const markdown = createParser({ linkify: true, breaks: true }).disable([
    'code',
    'entity',
    'hr',
    'image',
    'lheading',
    'reference',
    'table',
  ]);
  const { rules } = markdown.renderer;

  markdown.validateLink = (url) => ALLOWED_LINK.test(url);
  // ! Without this "readme.md" turns into a link to a real website
  markdown.linkify.set({ fuzzyLink: false });

  rules['link_open'] = (tokens, index, options, _env, self) => {
    const token = tokens[index];

    token.attrSet('title', String(token.attrGet('href')));
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer nofollow');

    return self.renderToken(tokens, index, options);
  };
  rules['heading_open'] = rules['heading_close'] = (
    tokens,
    index,
    options,
    _env,
    self,
  ) => {
    const token = tokens[index];
    token.tag = `h${Math.min(Number(token.tag.slice(1)) + HEADING_SHIFT, 6)}`;

    return self.renderToken(tokens, index, options);
  };

  rules['fence'] = (tokens, index, _options, env) => {
    const { highlight } = env as { highlight: Highlighter | null };
    const { content, info } = tokens[index];
    const [language] = info.trim().split(/\s/);

    return highlight
      ? `<pre><code class="hljs">${highlight(content, language)}</code></pre>\n`
      : `<pre><code>${markdown.utils.escapeHtml(content)}</code></pre>\n`;
  };

  return markdown;
}

export const markdown = createMarkdown();

export function hasCodeBlock(text: string): boolean {
  return markdown.parse(text, {}).some(({ type }) => type === 'fence');
}

export function renderMarkdown(
  text: string,
  highlight: Highlighter | null = null,
): string {
  const html = markdown.render(text, { highlight });
  const isBlank = !html.replace(/<[^>]*>/g, '').trim();

  // * A lone "#" or "-" is an empty heading or list, so show what was typed
  return isBlank ? `<p>${markdown.utils.escapeHtml(text)}</p>` : html;
}
