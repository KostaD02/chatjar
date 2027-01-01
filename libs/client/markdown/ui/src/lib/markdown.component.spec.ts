import { TestBed } from '@angular/core/testing';

import { ClipboardService } from '@chatjar/client/infra/core';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { MarkdownComponent } from './markdown.component';

const setup = async (text: string, isAvailable = true) => {
  const warn = vi.spyOn(console, 'warn');

  TestBed.configureTestingModule({
    providers: [
      { provide: ClipboardService, useValue: { isAvailable } },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(MarkdownComponent);
  fixture.componentRef.setInput('text', text);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;

  return { fixture, element, warn };
};

describe('MarkdownComponent', () => {
  it('follows the text', async () => {
    const { fixture, element } = await setup('**one**');

    expect(element.querySelector('strong')?.textContent).toBe('one');

    fixture.componentRef.setInput('text', '_two_');
    await fixture.whenStable();

    expect(element.querySelector('strong')).toBeNull();
    expect(element.querySelector('em')?.textContent).toBe('two');
  });

  it('keeps links safe after Angular cleaned the HTML', async () => {
    const { element, warn } = await setup(
      '[docs](https://example.com)\n\n3. three\n\n```js\n1\n```',
    );
    const link = element.querySelector('a');

    expect(link?.getAttribute('href')).toBe('https://example.com');
    expect(link?.target).toBe('_blank');
    expect(link?.rel).toBe('noopener noreferrer nofollow');
    expect(element.querySelector('ol')?.start).toBe(3);
    expect(warn).not.toHaveBeenCalled();
  });

  it('colours code and keeps one copy button for each block', async () => {
    const block = '```ts\nconst a = 1;\n```';
    const { fixture, element } = await setup(`${block}\n\n> ${'`inline`'}`);

    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(element.querySelector('.hljs-keyword')?.textContent).toBe('const');
    });

    expect(element.querySelectorAll('pre button')).toHaveLength(1);

    fixture.componentRef.setInput('text', `${block}\n\n${block}`);
    await fixture.whenStable();

    expect(element.querySelectorAll('pre button')).toHaveLength(2);

    fixture.componentRef.setInput('text', 'no code');
    await fixture.whenStable();

    expect(element.querySelector('button')).toBeNull();
  });

  it('has no copy button where copying is not allowed', async () => {
    const { element } = await setup('```\n1\n```', false);

    expect(element.querySelector('pre')).not.toBeNull();
    expect(element.querySelector('button')).toBeNull();
  });

  it('never turns text into elements', async () => {
    const { element } = await setup(
      '<img src=x onerror=alert(1)><script>alert(1)</script>',
    );

    expect(element.querySelector('img, script')).toBeNull();
    expect(element.textContent).toContain('<img src=x onerror=alert(1)>');
  });
});
