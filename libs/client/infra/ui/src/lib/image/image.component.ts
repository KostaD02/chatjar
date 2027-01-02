import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  signal,
} from '@angular/core';

const MAX_WIDTH = 400;
const MAX_HEIGHT = 320;

@Component({
  selector: 'cj-image',
  templateUrl: './image.component.html',
  styleUrl: './image.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageComponent {
  readonly source = input.required<string | Blob>();
  readonly width = input.required<number>();
  readonly height = input.required<number>();
  readonly label = input.required<string>();

  private readonly blobUrl = signal<string | null>(null);

  readonly link = computed(() => {
    const source = this.source();

    return typeof source === 'string' ? source : null;
  });
  readonly url = computed(() => this.link() ?? this.blobUrl());
  readonly shownWidth = computed(() =>
    Math.min(
      this.width(),
      MAX_WIDTH,
      (MAX_HEIGHT * this.width()) / this.height(),
    ),
  );

  constructor() {
    effect((onCleanup) => {
      const source = this.source();

      if (typeof source !== 'string') {
        const url = URL.createObjectURL(source);

        this.blobUrl.set(url);
        onCleanup(() => URL.revokeObjectURL(url));
      }
    });
  }
}
