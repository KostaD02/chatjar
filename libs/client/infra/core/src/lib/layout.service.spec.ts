import { TestBed } from '@angular/core/testing';

import { LayoutService } from './layout.service';

const setup = (matches: boolean) => {
  const query = Object.assign(new EventTarget(), { matches });
  // * jsdom has no matchMedia
  window.matchMedia = vi.fn(() => query as unknown as MediaQueryList);

  const service = TestBed.inject(LayoutService);
  const resize = (matches: boolean) =>
    query.dispatchEvent(Object.assign(new Event('change'), { matches }));

  return { service, resize };
};

describe('LayoutService', () => {
  it.each([true, false])('knows the view from the start (%s)', (isMobile) => {
    expect(setup(isMobile).service.isMobileView()).toBe(isMobile);
  });

  it('follows the width of the window', () => {
    const { service, resize } = setup(false);

    resize(true);

    expect(service.isMobileView()).toBe(true);
  });
});
