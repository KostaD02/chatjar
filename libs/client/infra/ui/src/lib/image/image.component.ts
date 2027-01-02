import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

import { openLightbox } from '@kostad/brand/js/lightbox';

import { I18nService } from '@chatjar/client/i18n/data-access';

const MAX_WIDTH = 400;
const MAX_HEIGHT = 320;

@Component({
  selector: 'cj-image',
  templateUrl: './image.component.html',
  styleUrl: './image.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageComponent {
  private readonly i18n = inject(I18nService);

  readonly source = input.required<string | Blob>();
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly label = input.required<string>();

  private readonly blobUrl = signal<string | null>(null);

  readonly url = computed(() => {
    const source = this.source();

    return typeof source === 'string' ? source : this.blobUrl();
  });
  readonly shownWidth = computed(() =>
    Math.min(
      this.width(),
      MAX_WIDTH,
      (MAX_HEIGHT * this.width()) / this.height(),
    ),
  );

  private lightbox: HTMLDialogElement | null = null;

  constructor() {
    effect((onCleanup) => {
      const source = this.source();

      if (typeof source !== 'string') {
        const url = URL.createObjectURL(source);

        this.blobUrl.set(url);
        onCleanup(() => URL.revokeObjectURL(url));
      }
    });

    inject(DestroyRef).onDestroy(() => this.lightbox?.close());
  }

  open(picture: HTMLImageElement): void {
    this.lightbox = openLightbox(picture, {
      upscale: false,
      labels: {
        close: this.i18n.translate('ui.dialog.close'),
        zoomIn: this.i18n.translate('ui.image.zoom_in'),
        zoomOut: this.i18n.translate('ui.image.zoom_out'),
      },
    });
  }
}
