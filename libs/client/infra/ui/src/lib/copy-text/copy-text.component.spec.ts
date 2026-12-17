import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { CopyTextComponent } from './copy-text.component';

const setup = async (clipboard?: object) => {
  vi.stubGlobal('navigator', { clipboard });
  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(CopyTextComponent);
  fixture.componentRef.setInput('text', 'secret');
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;

  return { fixture, element, button: element.querySelector('button') };
};

describe('CopyTextComponent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('copies the text and says so until it changes', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const { fixture, button } = await setup({ writeText });
    const label = () => button?.textContent?.trim();

    button?.click();

    expect(writeText).toHaveBeenCalledWith('secret');
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(label()).toBe('ui.copy.done');
    });

    fixture.componentRef.setInput('text', 'another');
    await fixture.whenStable();

    expect(label()).toBe('ui.copy.copy');
  });

  it('still shows the text where copying is not allowed', async () => {
    const { element, button } = await setup();

    expect(button).toBeNull();
    expect(element.textContent).toContain('secret');
  });
});
