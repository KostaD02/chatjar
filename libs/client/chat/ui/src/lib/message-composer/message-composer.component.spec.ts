import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { MessageComposerComponent } from './message-composer.component';

const setup = async (isDisabled = false) => {
  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(MessageComposerComponent);
  const sent: string[] = [];

  fixture.componentRef.setInput('isDisabled', isDisabled);
  fixture.componentInstance.send.subscribe((text) => sent.push(text));
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const textarea = element.querySelector('textarea') as HTMLTextAreaElement;
  const button = element.querySelector('button') as HTMLButtonElement;

  const type = async (text: string) => {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const pressEnter = async (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      cancelable: true,
      ...init,
    });
    textarea.dispatchEvent(event);
    await fixture.whenStable();

    return event;
  };

  const setText = async (text: string) => {
    fixture.componentRef.setInput('text', text);
    await fixture.whenStable();
  };

  return { textarea, button, sent, type, setText, pressEnter };
};

describe('MessageComposerComponent', () => {
  it('sends trimmed text on Enter and clears the field', async () => {
    const { textarea, sent, type, pressEnter } = await setup();

    await type('  hello  ');
    const event = await pressEnter();

    expect(sent).toEqual(['hello']);
    expect(textarea.value).toBe('');
    expect(event.defaultPrevented).toBe(true);
  });

  it('shows the text it is given', async () => {
    const { textarea, setText } = await setup();

    await setText('draft');

    expect(textarea.value).toBe('draft');
  });

  it('sends when the button is clicked', async () => {
    const { button, sent, type } = await setup();

    await type('hello');
    button.click();

    expect(sent).toEqual(['hello']);
  });

  it.each([{ shiftKey: true }, { isComposing: true }])(
    'keeps writing on Enter with %o',
    async (init) => {
      const { sent, type, pressEnter } = await setup();

      await type('hello');
      const event = await pressEnter(init);

      expect(sent).toEqual([]);
      expect(event.defaultPrevented).toBe(false);
    },
  );

  it('does not send blank text', async () => {
    const { button, sent, type, pressEnter } = await setup();

    await type('  \n ');
    await pressEnter();

    expect(button.disabled).toBe(true);
    expect(sent).toEqual([]);
  });

  it('can be disabled', async () => {
    const { textarea, button, type } = await setup(true);

    await type('hello');

    expect(textarea.disabled).toBe(true);
    expect(button.disabled).toBe(true);
  });
});
