import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { DrawerComponent } from './drawer.component';

@Component({
  imports: [DrawerComponent],
  template: `
    <cj-drawer heading="Menu" (closed)="closed()">
      <a href="#chat">Chat</a>
      <p>nino</p>
    </cj-drawer>
  `,
})
class HostComponent {
  readonly closed = vi.fn();
}

const setup = async () => {
  // * jsdom can't open dialogs
  const showModal = vi.fn();
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.dispatchEvent(new Event('close'));
  });
  Object.assign(HTMLDialogElement.prototype, { showModal, close });

  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(HostComponent);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const click = (selector: string) =>
    element.querySelector<HTMLElement>(selector)?.click();

  return { click, showModal, closed: fixture.componentInstance.closed };
};

describe('DrawerComponent', () => {
  it('opens by itself', async () => {
    const { showModal } = await setup();

    expect(showModal).toHaveBeenCalledOnce();
  });

  it.each(['a', 'dialog', '.drawer__close'])(
    'closes after a click on %s',
    async (selector) => {
      const { click, closed } = await setup();

      click(selector);

      expect(closed).toHaveBeenCalledOnce();
    },
  );

  it('stays open after a click on its text', async () => {
    const { click, closed } = await setup();

    click('p');

    expect(closed).not.toHaveBeenCalled();
  });
});
