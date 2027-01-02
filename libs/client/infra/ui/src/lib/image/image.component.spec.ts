import { TestBed } from '@angular/core/testing';

import { ImageComponent } from './image.component';

const setup = async (source: string | Blob, width = 1600, height = 800) => {
  const urls = {
    createObjectURL: vi.fn(() => 'blob:picture'),
    revokeObjectURL: vi.fn(),
  };
  Object.assign(URL, urls);

  const fixture = TestBed.createComponent(ImageComponent);
  Object.entries({ source, width, height, label: 'A cat' }).forEach(
    ([name, value]) => fixture.componentRef.setInput(name, value),
  );
  await fixture.whenStable();

  const element: HTMLElement = fixture.nativeElement;

  return {
    fixture,
    urls,
    link: element.querySelector('a'),
    picture: element.querySelector('img'),
  };
};

describe('ImageComponent', () => {
  it('shows an address and links to the full size', async () => {
    const { link, picture, urls } = await setup('/cat.png');

    expect(link?.getAttribute('href')).toBe('/cat.png');
    expect(picture?.getAttribute('src')).toBe('/cat.png');
    expect(picture?.alt).toBe('A cat');
    expect(urls.createObjectURL).not.toHaveBeenCalled();
  });

  it('shows a file that is not sent yet and cleans up after it', async () => {
    const { fixture, link, picture, urls } = await setup(new Blob(['cat']));

    expect(link?.hasAttribute('href')).toBe(false);
    expect(picture?.getAttribute('src')).toBe('blob:picture');

    fixture.destroy();

    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:picture');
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
