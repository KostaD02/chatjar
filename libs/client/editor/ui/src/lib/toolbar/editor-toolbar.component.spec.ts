import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { EDITOR_TOOLS } from '@chatjar/client/editor/core';
import { I18nService } from '@chatjar/client/i18n/data-access';

import { EditorToolbarComponent } from './editor-toolbar.component';

describe('EditorToolbarComponent', () => {
  it('shows every tool, marks the ones in use and passes clicks on', async () => {
    const editor = {
      activeTools: signal(['italic']),
      isDisabled: signal(false),
      use: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: I18nService, useValue: { translate: (key: string) => key } },
      ],
    });
    const fixture = TestBed.createComponent(EditorToolbarComponent);
    fixture.componentRef.setInput('editor', editor);
    await fixture.whenStable();

    const buttons = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ];
    const pressed = buttons.filter(
      (button) => button.getAttribute('aria-pressed') === 'true',
    );
    buttons[0].click();

    expect(buttons).toHaveLength(EDITOR_TOOLS.length);
    expect(pressed.map((button) => button.title)).toEqual(['ui.editor.italic']);
    expect(editor.use).toHaveBeenCalledWith(EDITOR_TOOLS[0]);
  });
});
