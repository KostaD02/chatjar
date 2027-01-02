import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { MESSAGE_LIMITS } from '@chatjar/infra';

import { LayoutService, LocalStorageService } from '@chatjar/client/infra/core';
import { StorageKeys } from '@chatjar/client/infra/types';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { MessageComposerComponent } from './message-composer.component';

interface Options {
  isDisabled?: boolean;
  isMobile?: boolean;
  mode?: string | null;
}

const setup = async ({
  isDisabled = false,
  isMobile = false,
  mode = 'markdown',
}: Options = {}) => {
  const changes$ = new Subject<Pick<StorageEvent, 'key'>>();
  const storage = {
    changes$,
    getItem: vi.fn(() => mode),
    setItem: vi.fn(),
  };

  TestBed.configureTestingModule({
    providers: [
      {
        provide: LayoutService,
        useValue: { isMobileView: signal(isMobile) },
      },
      { provide: LocalStorageService, useValue: storage },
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
  const button = element.querySelector('[type=submit]') as HTMLButtonElement;
  const click = async (selector: string) => {
    element.querySelector<HTMLElement>(selector)?.click();
    await fixture.whenStable();
  };

  const type = async (text: string) => {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const pickElsewhere = (picked: string) => {
    storage.getItem.mockReturnValue(picked);
    changes$.next({ key: StorageKeys.EditorMode });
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

  return {
    fixture,
    element,
    storage,
    pickElsewhere,
    textarea,
    button,
    sent,
    type,
    click,
    setText,
    pressEnter,
  };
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

  describe('images', () => {
    const FILE = new File(['pixels'], 'photo.png', { type: 'image/png' });
    const IMAGE = { blob: FILE, width: 640, height: 480 };
    const attach = async (canAttach = true) => {
      Object.assign(URL, {
        createObjectURL: () => 'blob:picture',
        revokeObjectURL: vi.fn(),
      });
      const context = await setup();
      const { fixture, element } = context;
      const attached = vi.fn();
      const detached = vi.fn();
      const paste = (files: File[], text = '') =>
        element.querySelector('form')?.dispatchEvent(
          Object.assign(new Event('paste'), {
            clipboardData: { files, getData: () => text },
          }),
        );

      fixture.componentInstance.attached.subscribe(attached);
      fixture.componentInstance.detached.subscribe(detached);
      fixture.componentRef.setInput('canAttach', canAttach);
      await fixture.whenStable();

      return { ...context, attached, detached, paste };
    };

    it('takes a pasted image, but not the picture of copied text', async () => {
      const { attached, paste } = await attach();

      paste([FILE], 'a table');
      paste([]);

      expect(attached).not.toHaveBeenCalled();

      paste([FILE]);

      expect(attached).toHaveBeenCalledExactlyOnceWith(FILE);
    });

    it('takes nothing from people who cannot send images', async () => {
      const { element, attached, paste } = await attach(false);

      paste([FILE]);

      expect(attached).not.toHaveBeenCalled();
      expect(element.querySelector('input[type=file]')).toBeNull();
    });

    it('can send or remove an image without any text', async () => {
      const { fixture, button, sent, detached, click } = await attach();

      expect(button.disabled).toBe(true);

      fixture.componentRef.setInput('image', IMAGE);
      await fixture.whenStable();
      button.click();
      await click('.composer__remove');

      expect(sent).toEqual(['']);
      expect(detached).toHaveBeenCalledOnce();
    });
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
    const { textarea, button, type } = await setup({ isDisabled: true });

    await type('hello');

    expect(textarea.disabled).toBe(true);
    expect(button.disabled).toBe(true);
  });

  it('starts a new line on Enter on phones, where Ctrl still sends', async () => {
    const { sent, type, pressEnter } = await setup({ isMobile: true });

    await type('hello');
    const event = await pressEnter();

    expect(sent).toEqual([]);
    expect(event.defaultPrevented).toBe(false);

    await pressEnter({ ctrlKey: true });

    expect(sent).toEqual(['hello']);
  });

  it('counts only when the limit is close, and never sends too much', async () => {
    const { element, button, sent, setText, click } = await setup();
    const counter = () => element.querySelector('.composer__counter');

    await setText('a');

    expect(counter()).toBeNull();

    await setText('a'.repeat(MESSAGE_LIMITS.TEXT_LENGTH));

    expect(counter()).not.toBeNull();
    expect(button.disabled).toBe(false);

    await setText('a'.repeat(MESSAGE_LIMITS.TEXT_LENGTH + 1));
    await click('[type=submit]');

    expect(button.disabled).toBe(true);
    expect(sent).toEqual([]);
  });

  it('starts with rich text and remembers a switch to Markdown', async () => {
    const { element, storage, setText, click } = await setup({ mode: null });
    await setText('**hello**');

    await vi.waitFor(() =>
      expect(element.querySelector('cj-editor strong')?.textContent).toBe(
        'hello',
      ),
    );

    await click('.composer__mode');

    expect(element.querySelector('cj-editor')).toBeNull();
    expect(element.querySelector('textarea')?.value).toBe('**hello**');
    expect(storage.setItem).toHaveBeenLastCalledWith(
      StorageKeys.EditorMode,
      'markdown',
    );

    await click('.composer__mode');

    expect(storage.setItem).toHaveBeenLastCalledWith(
      StorageKeys.EditorMode,
      'rich-text',
    );
  });

  it('follows a mode picked in another tab and keeps the text', async () => {
    const { fixture, element, storage, type, pickElsewhere } = await setup();
    await type('**hello**');

    pickElsewhere('rich-text');

    await vi.waitFor(() =>
      expect(element.querySelector('cj-editor strong')?.textContent).toBe(
        'hello',
      ),
    );

    pickElsewhere('markdown');
    await fixture.whenStable();

    expect(element.querySelector('textarea')?.value).toBe('**hello**');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('keeps an edited text until it is saved', async () => {
    const { fixture, element, textarea, sent, type, pressEnter } =
      await setup();
    fixture.componentRef.setInput('isEditing', true);
    await type('better');

    await pressEnter();

    expect(element.querySelector('.composer__editing')).not.toBeNull();
    expect(sent).toEqual(['better']);
    expect(textarea.value).toBe('better');
  });

  it('cancels an edit with Escape or the button', async () => {
    const { fixture, textarea, click } = await setup();
    const cancelled = vi.fn();
    const pressEscape = (isComposing = false) =>
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          isComposing,
        }),
      );
    fixture.componentInstance.cancelled.subscribe(cancelled);

    pressEscape();

    expect(cancelled).not.toHaveBeenCalled();

    fixture.componentRef.setInput('isEditing', true);
    await fixture.whenStable();
    pressEscape(true);

    expect(cancelled).not.toHaveBeenCalled();

    pressEscape();
    await click('.composer__editing button');

    expect(cancelled).toHaveBeenCalledTimes(2);
  });

  it('keeps the tools behind a button on phones', async () => {
    const { element, click } = await setup({ isMobile: true });

    expect(element.querySelector('.composer__tools')).toBeNull();

    await click('.composer__tools-toggle');

    expect(element.querySelector('.composer__tools')).not.toBeNull();
  });
});
