import { TestBed } from '@angular/core/testing';

import { I18nService } from '@chatjar/client/i18n/data-access';

import { ImageComponent } from './image.component';

const setup = async (source: string | Blob, width = 1600, height = 800) => {
  const urls = {
    createObjectURL: vi.fn(() => 'blob:picture'),
    revokeObjectURL: vi.fn(),
  };
  Object.assign(URL, urls);
  Object.assign(HTMLDialogElement.prototype, {
    showModal: vi.fn(),
    close(this: HTMLDialogElement) {
      this.dispatchEvent(new Event('close'));
    },
  });

  TestBed.configureTestingModule({
    providers: [
      { provide: I18nService, useValue: { translate: (key: string) => key } },
    ],
  });

  const fixture = TestBed.createComponent(ImageComponent);
  Object.entries({ source, width, height, label: 'A cat' }).forEach(
    ([name, value]) => fixture.componentRef.setInput(name, value),
  );
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;

  return {
    fixture,
    element,
    urls,
    picture: element.querySelector('img'),
  };
};

describe('ImageComponent', () => {
  afterEach(() => document.querySelector('dialog')?.remove());

  it('shows an image from an address', async () => {
    const { picture, urls } = await setup('/cat.png');

    expect(picture?.getAttribute('src')).toBe('/cat.png');
    expect(picture?.alt).toBe('A cat');
    expect(urls.createObjectURL).not.toHaveBeenCalled();
  });

  it('shows a file that is not sent yet and cleans up after it', async () => {
    const { fixture, picture, urls } = await setup(new Blob(['cat']));

    expect(picture?.getAttribute('src')).toBe('blob:picture');

    fixture.destroy();

    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:picture');
  });

  it('opens full screen with translated buttons', async () => {
    const { element } = await setup('/cat.png');

    expect(document.querySelector('dialog')).toBeNull();

    element.querySelector('button')?.click();

    const dialog = document.querySelector('dialog');
    const buttons = [...(dialog?.querySelectorAll('button') ?? [])];

    expect(dialog?.getAttribute('aria-label')).toBe('A cat');
    expect(dialog?.querySelector('img')?.getAttribute('src')).toBe('/cat.png');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'ui.image.zoom_out',
      'ui.image.zoom_in',
      'ui.dialog.close',
    ]);
  });

  it('closes full screen when the image is gone', async () => {
    const { fixture, element } = await setup('/cat.png');

    element.querySelector('button')?.click();
    fixture.destroy();

    expect(document.querySelector('dialog')).toBeNull();
  });

  it.each([
    ['wide', 1600, 800, '400px'],
    ['tall', 800, 1600, '160px'],
    ['small', 20, 10, '20px'],
  ])('keeps the shape of a %s image', async (_, width, height, shown) => {
    const { picture } = await setup('/cat.png', width, height);

    expect(picture?.style.width).toBe(shown);
  });
});
