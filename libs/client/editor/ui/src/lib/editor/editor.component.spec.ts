import { TestBed } from '@angular/core/testing';

import { EDITOR_TOOLS } from '@chatjar/client/editor/core';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { EditorComponent } from './editor.component';

const setup = async (inputs: Record<string, unknown> = {}) => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal: vi.fn(),
    close: vi.fn(),
  });

  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(EditorComponent);
  const set = async (inputs: Record<string, unknown>) => {
    Object.entries(inputs).forEach(([name, value]) =>
      fixture.componentRef.setInput(name, value),
    );
    await fixture.whenStable();
  };

  await set({ label: 'Write a message', ...inputs });

  const component = fixture.componentInstance;
  const element: HTMLElement = fixture.nativeElement;
  const field = element.querySelector('[role=textbox]') as HTMLElement;
  const use = async (id: string) => {
    const tool = EDITOR_TOOLS.find((tool) => tool.id === id);

    if (tool) {
      component.use(tool);
    }

    await fixture.whenStable();
  };

  return { fixture, component, element, field, set, use };
};

describe('EditorComponent', () => {
  it('shows Markdown as formatted text', async () => {
    const { component, field } = await setup({ text: '**one**\n- two' });

    expect(field.querySelector('strong')?.textContent).toBe('one');
    expect(field.querySelector('li')?.textContent).toBe('two');
    expect(component.text()).toBe('**one**\n- two');
  });

  it('writes Markdown and says which tools are on', async () => {
    const { component, use } = await setup({ text: 'one' });

    await use('heading');

    expect(component.text()).toBe('# one');
    expect(component.activeTools()).toEqual(['heading']);
  });

  it('leaves pasted files to the composer', async () => {
    const { component, field } = await setup({ text: 'one' });
    const onPaste = vi.fn();
    const event = Object.assign(
      new Event('paste', { bubbles: true, cancelable: true }),
      { clipboardData: { files: [new File([], 'a.png')], getData: () => '' } },
    );
    field.parentElement?.addEventListener('paste', onPaste);

    field.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(onPaste).toHaveBeenCalledOnce();
    expect(component.text()).toBe('one');
  });

  it('follows changes from outside', async () => {
    const { component, field, set, use } = await setup({ text: 'one' });

    await set({ text: '' });

    expect(field.textContent).toBe('');

    await set({ text: 'two' });
    await use('quote');

    expect(component.text()).toBe('> two');
  });

  it('continues at the end of the text it is given', async () => {
    const { component, set, use } = await setup();

    await set({ text: 'one\n\ntwo' });
    await use('quote');

    expect(component.text()).toBe('one\n\n> two');
  });

  it('asks for the address of a new link', async () => {
    const { fixture, component, element, use } = await setup();

    await use('link');

    const address = element.querySelector<HTMLInputElement>('#link-address');
    expect(address).not.toBeNull();

    if (address) {
      address.value = 'example.com';
    }
    element.querySelector<HTMLElement>('form button')?.click();
    await fixture.whenStable();

    expect(component.text()).toBe('https://example.com');
    expect(element.querySelector('dialog')).toBeNull();
  });

  it('tells when the message should be sent', async () => {
    const { component, field } = await setup({ text: 'one' });
    const submitted = vi.fn();
    component.submitted.subscribe(submitted);

    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );

    expect(submitted).toHaveBeenCalledOnce();
  });

  it('can be disabled', async () => {
    const { field, set } = await setup();

    expect(field.getAttribute('contenteditable')).toBe('true');

    await set({ isDisabled: true });

    expect(field.getAttribute('contenteditable')).toBe('false');
  });
});
