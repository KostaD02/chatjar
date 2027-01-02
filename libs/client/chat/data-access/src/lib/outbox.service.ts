import { computed, inject, Injectable, signal } from '@angular/core';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { createNonce } from './nonce';
import { OutgoingImage } from './prepare-image';

export interface OutgoingMessage {
  nonce: string;
  authorId: string;
  channelId: string;
  text: string;
  image: OutgoingImage | null;
  errorKey: string | null;
}

@Injectable({ providedIn: 'root' })
export class OutboxService {
  private readonly identityService = inject(IdentityService);

  private readonly _messages = signal<OutgoingMessage[]>([]);

  // * Another tab can switch identities, and nobody may send for someone else
  readonly messages = computed(() =>
    this._messages().filter(
      ({ authorId }) => authorId === this.identityService.actor()?.id,
    ),
  );

  add(
    channelId: string,
    text: string,
    image: OutgoingImage | null = null,
  ): OutgoingMessage | null {
    const authorId = this.identityService.actor()?.id;

    if (!authorId) {
      return null;
    }

    const message: OutgoingMessage = {
      nonce: createNonce(),
      authorId,
      channelId,
      text,
      image,
      errorKey: null,
    };

    this._messages.update((messages) => [...messages, message]);

    return message;
  }

  remove(nonce: string | null): void {
    this._messages.update((messages) =>
      messages.filter((message) => message.nonce !== nonce),
    );
  }

  setError(nonce: string | null, errorKey: string | null): void {
    this._messages.update((messages) =>
      messages.map((message) =>
        message.nonce === nonce ? { ...message, errorKey } : message,
      ),
    );
  }

  dropForeign(): void {
    this._messages.set(this.messages());
  }
}
