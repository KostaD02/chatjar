import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ActorRef } from '@chatjar/infra';

import { IdentityService } from '@chatjar/client/identity/data-access';

import { OutboxService } from './outbox.service';

const GUEST: ActorRef = { kind: 'guest', id: '1', name: 'quiet-otter-4821' };
const USER: ActorRef = { kind: 'user', id: '2', name: 'nino' };

const setup = () => {
  const actor = signal<ActorRef | null>(GUEST);

  TestBed.configureTestingModule({
    providers: [{ provide: IdentityService, useValue: { actor } }],
  });

  const service = TestBed.inject(OutboxService);
  const texts = () => service.messages().map(({ text }) => text);

  return { service, actor, texts };
};

describe('OutboxService', () => {
  it('holds messages until they are removed', () => {
    const { service, texts } = setup();
    const first = service.add('channel-1', 'one');
    service.add('channel-1', 'two');

    service.remove(first?.nonce ?? null);

    expect(texts()).toEqual(['two']);
  });

  it('remembers why a message was refused', () => {
    const { service } = setup();
    const nonce = service.add('channel-1', 'one')?.nonce ?? null;

    service.setError(nonce, 'errors.messages.muted');

    expect(service.messages()[0].errorKey).toBe('errors.messages.muted');
  });

  it('shows only messages of the current identity', () => {
    const { service, actor, texts } = setup();

    service.add('channel-1', 'from the guest');
    actor.set(USER);

    expect(texts()).toEqual([]);

    service.dropForeign();
    actor.set(GUEST);

    expect(texts()).toEqual([]);
  });

  it('takes nothing without an identity', () => {
    const { service, actor } = setup();
    actor.set(null);

    expect(service.add('channel-1', 'one')).toBeNull();
  });
});
