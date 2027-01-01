import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { MenuComponent } from './menu.component';

const ITEMS = [
  { id: 'block', labelKey: 'ui.dm.block', icon: 'ban' },
  { id: 'hide', labelKey: 'ui.dm.hide', icon: 'close', hintKey: 'hint' },
];

const setup = async () => {
  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(MenuComponent);
  fixture.componentRef.setInput('label', 'More');
  fixture.componentRef.setInput('items', ITEMS);
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;
  const list = element.querySelector('[popover]');
  // * jsdom has no popovers, so tell the menu what the browser would
  const toggle = async (newState: 'open' | 'closed') => {
    list?.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
    await fixture.whenStable();
  };
  const items = () => [...element.querySelectorAll<HTMLElement>('.menu__item')];

  return { component: fixture.componentInstance, element, list, toggle, items };
};

describe('MenuComponent', () => {
  it('has its items only while it is open', async () => {
    const { items, toggle } = await setup();

    expect(items()).toEqual([]);

    await toggle('open');

    expect(items()).toHaveLength(2);
    expect(items()[1].textContent).toContain('hint');

    await toggle('closed');

    expect(items()).toEqual([]);
  });

  it('says what was chosen and lets the browser close it', async () => {
    const { component, list, items, toggle } = await setup();
    const selected = vi.fn();
    component.selected.subscribe(selected);

    await toggle('open');
    items()[1].click();

    expect(selected).toHaveBeenCalledExactlyOnceWith('hide');
    expect(items()[1].getAttribute('popovertarget')).toBe(list?.id);
    expect(items()[1].getAttribute('popovertargetaction')).toBe('hide');
  });

  it('opens the list next to its own button', async () => {
    const first = await setup();
    TestBed.resetTestingModule();
    const second = await setup();
    const target = ({ element }: typeof first) =>
      element.querySelector('.menu__trigger')?.getAttribute('popovertarget');

    expect(target(first)).toBe(first.list?.id);
    expect(target(first)).not.toBe(target(second));
  });
});
