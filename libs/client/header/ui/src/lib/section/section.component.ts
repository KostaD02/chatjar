import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';

import { filter, map } from 'rxjs';

import { NavigationItem } from '@chatjar/client/header/types';
import { TranslatePipe } from '@chatjar/client/i18n/ui';

import { NavigationListComponent } from '../navigation-list/navigation-list.component';

@Component({
  selector: 'cj-section',
  imports: [NavigationListComponent, TranslatePipe],
  templateUrl: './section.component.html',
  styleUrl: './section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionComponent {
  private readonly router = inject(Router);

  readonly heading = input.required<string>();
  readonly items = input.required<readonly NavigationItem[]>();

  private readonly path = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.getPath()),
    ),
    { initialValue: this.getPath() },
  );

  readonly current = computed(() =>
    this.items().find(({ path }) => path === this.path()),
  );

  private getPath(): string {
    return this.router.url.split(/[?#]/)[0];
  }
}
