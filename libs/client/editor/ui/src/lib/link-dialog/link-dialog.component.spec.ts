import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { LinkDialogComponent } from './link-dialog.component';

const setup = async (hasText = false) => {
  // * jsdom can't open dialogs
  HTMLDialogElement.prototype.showModal = vi.fn();

  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(LinkDialogComponent);
  const added = vi.fn();
  fixture.componentRef.setInput('hasText', hasText);
  fixture.componentInstance.added.subscribe(added);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const add = async (values: Record<string, string>) => {
    Object.entries(values).forEach(([name, value]) => {
      const input = element.querySelector<HTMLInputElement>(`[name=${name}]`);

      if (input) {
        input.value = value;
      }
    });
    element.querySelector<HTMLElement>('form button')?.click();
    await fixture.whenStable();
  };

  return { element, add, added };
};

describe('LinkDialogComponent', () => {
  it.each([
    ['https://example.com/a', 'https://example.com/a'],
    ['example.com', 'https://example.com'],
    ['me@example.com', 'mailto:me@example.com'],
    ['mailto:me@example.com', 'mailto:me@example.com'],
  ])('accepts %s', async (address, href) => {
    const { add, added } = await setup();

    await add({ address, text: ' docs ' });

    expect(added).toHaveBeenCalledWith({ href, text: 'docs' });
  });

  it.each(['', 'javascript:alert(1)', 'file:///etc', 'not an address'])(
    'refuses "%s"',
    async (address) => {
      const { element, add, added } = await setup();

      await add({ address });

      expect(added).not.toHaveBeenCalled();
      expect(element.querySelector('[role=alert]')).not.toBeNull();
    },
  );

  it('asks for no text when some is selected', async () => {
    const { element } = await setup(true);

    expect(element.querySelector('[name=text]')).toBeNull();
  });
});
