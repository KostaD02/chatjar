import { TestBed } from '@angular/core/testing';

import { HighlightService } from './highlight.service';

const setup = async () => {
  const service = TestBed.inject(HighlightService);

  service.load();
  const highlight = await vi.waitFor(() => {
    const highlighter = service.highlighter();
    expect(highlighter).not.toBeNull();
    return highlighter as NonNullable<typeof highlighter>;
  });

  return { highlight };
};

describe('HighlightService', () => {
  it('waits until it is needed', () => {
    expect(TestBed.inject(HighlightService).highlighter()).toBeNull();
  });

  it('colours the given language', async () => {
    const { highlight } = await setup();

    expect(highlight('const a = 1;', 'ts')).toContain(
      '<span class="hljs-keyword">const</span>',
    );
  });

  it.each(['', 'unknown'])('guesses the language for %j', async (language) => {
    const { highlight } = await setup();

    expect(highlight('def hello(name):\n  print(name)', language)).toContain(
      '<span class="hljs-keyword">def</span>',
    );
  });

  it('keeps HTML as text', async () => {
    const { highlight } = await setup();

    expect(highlight('<img src=x onerror=alert(1)>', 'html')).not.toContain(
      '<img',
    );
  });
});
