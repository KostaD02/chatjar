import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { DialogComponent } from './dialog.component';

const setup = async () => {
  // * jsdom can't open dialogs
  const showModal = vi.fn();
  HTMLDialogElement.prototype.showModal = showModal;

  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(DialogComponent);
  fixture.componentRef.setInput('heading', 'nino');
  await fixture.whenStable();

  return { fixture, showModal, element: fixture.nativeElement as HTMLElement };
};

describe('DialogComponent', () => {
  it('opens by itself and shows its heading', async () => {
    const { element, showModal } = await setup();

    expect(showModal).toHaveBeenCalledOnce();
    expect(element.querySelector('h2')?.textContent).toBe('nino');
  });

  it('tells when it was closed', async () => {
    const { fixture, element } = await setup();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    element.querySelector('dialog')?.dispatchEvent(new Event('close'));

    expect(closed).toHaveBeenCalledOnce();
  });
});
