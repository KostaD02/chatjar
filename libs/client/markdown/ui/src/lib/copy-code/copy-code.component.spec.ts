import { TestBed } from '@angular/core/testing';

import { of, throwError } from 'rxjs';

import { ClipboardService } from '@chatjar/client/infra/core';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { CopyCodeComponent } from './copy-code.component';

const setup = async () => {
  const clipboard = { copy: vi.fn(() => of(undefined)) };

  TestBed.configureTestingModule({
    providers: [
      { provide: ClipboardService, useValue: clipboard },
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(CopyCodeComponent);
  fixture.componentRef.setInput('code', 'const a = 1;\n');
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const click = async () => {
    element.querySelector('button')?.click();
    await fixture.whenStable();
  };
  const status = () =>
    element.querySelector('[role=status]')?.textContent?.trim();

  return { fixture, click, status, clipboard };
};

describe('CopyCodeComponent', () => {
  afterEach(() => vi.useRealTimers());

  it('copies the code without its last line break and says so for a moment', async () => {
    const { fixture, click, status, clipboard } = await setup();
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'Date'] });

    await click();

    expect(clipboard.copy).toHaveBeenCalledWith('const a = 1;');
    expect(status()).toBe('ui.copy.done');

    vi.advanceTimersByTime(2000);
    await fixture.whenStable();

    expect(status()).toBe('');
  });

  it('can be used again after the browser refused', async () => {
    const { click, status, clipboard } = await setup();
    clipboard.copy.mockReturnValueOnce(throwError(() => new Error('denied')));

    await click();

    expect(status()).toBe('ui.copy.failed');

    await click();

    expect(status()).toBe('ui.copy.done');
  });
});
