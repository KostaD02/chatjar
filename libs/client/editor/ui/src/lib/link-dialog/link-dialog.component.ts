import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';

import { DialogComponent } from '@chatjar/client/infra/ui';

import { TranslatePipe } from '@chatjar/client/i18n/ui';
import { markdown } from '@chatjar/client/markdown/core';

export interface NewLink {
  href: string;
  text: string;
}

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

@Component({
  selector: 'cj-link-dialog',
  imports: [DialogComponent, TranslatePipe],
  templateUrl: './link-dialog.component.html',
  styleUrl: './link-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinkDialogComponent {
  readonly hasText = input.required<boolean>();

  readonly added = output<NewLink>();
  readonly closed = output<void>();

  readonly isInvalid = signal(false);

  add(event: Event): void {
    event.preventDefault();

    const form = new FormData(event.target as HTMLFormElement);
    const getValue = (name: string) => String(form.get(name) ?? '').trim();
    const href = this.getHref(getValue('address'));

    if (href) {
      this.added.emit({ href, text: getValue('text') });
    } else {
      this.isInvalid.set(true);
    }
  }

  private getHref(address: string): string | null {
    const isEmail = /^[^\s@/:]+@[^\s@/]+$/.test(address);
    const prefix = isEmail ? 'mailto:' : 'https://';
    const href = SCHEME.test(address) ? address : prefix + address;

    return URL.canParse(href) && markdown.validateLink(href) ? href : null;
  }
}
